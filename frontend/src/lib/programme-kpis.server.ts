import { and, eq, gte, inArray, lte, sql, type SQL } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  AGE_BAND_LABELS,
  achievementPercent,
  ageBandKey,
  isChildBeneficiary,
  isMalnutritionMuac,
  PROGRAMME_METRIC_KEYS,
  PROGRAMME_METRIC_LABELS,
  type ProgrammeKpiSnapshot,
  type ProgrammeMetricKey,
} from "@/lib/programme-metrics";

export type { ProgrammeKpiSnapshot };
import {
  appointments,
  assessments,
  interventions,
  patients,
  programmeTargets,
  programmes,
  type ProgrammeRow,
  type ProgrammeTargetRow,
} from "@/lib/schema";
import { todayISO } from "@/lib/format";

export type ProgrammeKpiFilters = {
  programmeId?: string | null;
  clinicId?: string | null;
  district?: string | null;
  from?: string | null;
  to?: string | null;
  /** Restrict patient universe to these clinic ids (tenancy). Empty = none. */
  viewableClinicIds?: string[] | null;
  /** Owning dietitian email — used when the user is not a clinic admin. */
  userEmail?: string | null;
  isAdmin?: boolean;
};

function inPeriod(isoDate: string | null | undefined, from?: string | null, to?: string | null) {
  if (!isoDate) return false;
  const day = isoDate.slice(0, 10);
  if (from && day < from) return false;
  if (to && day > to) return false;
  return true;
}

function serializeProgramme(row: ProgrammeRow) {
  return {
    id: row.id,
    name: row.name,
    organization_name: row.organizationName,
    clinic_id: row.clinicId,
    district: row.district,
    challenges: row.challenges,
    recommendations: row.recommendations,
  };
}

async function loadProgramme(filters: ProgrammeKpiFilters) {
  if (!filters.programmeId) return null;
  const [row] = await db
    .select()
    .from(programmes)
    .where(eq(programmes.id, filters.programmeId))
    .limit(1);
  return row ?? null;
}

function patientScopeSql(filters: ProgrammeKpiFilters, programme: ProgrammeRow | null) {
  const parts: SQL[] = [];
  const clinicId = filters.clinicId || programme?.clinicId || null;
  const district = filters.district || programme?.district || null;

  if (!filters.isAdmin) {
    const ids = filters.viewableClinicIds ?? [];
    const email = filters.userEmail?.toLowerCase();
    if (ids.length && email) {
      parts.push(
        sql`(${inArray(patients.clinicId, ids)} or lower(coalesce(${patients.dietitianEmail}, '')) = ${email})`,
      );
    } else if (ids.length) {
      parts.push(inArray(patients.clinicId, ids));
    } else if (email) {
      parts.push(
        sql`lower(coalesce(${patients.dietitianEmail}, '')) = ${email}`,
      );
    } else {
      parts.push(sql`false`);
    }
  }
  if (clinicId) parts.push(eq(patients.clinicId, clinicId));
  if (district) {
    parts.push(
      sql`lower(coalesce(${patients.district}, '')) = ${district.toLowerCase()}`,
    );
  }
  return parts.length ? and(...parts) : undefined;
}

export async function computeProgrammeKpis(
  filters: ProgrammeKpiFilters,
): Promise<ProgrammeKpiSnapshot> {
  const programme = await loadProgramme(filters);
  const from = filters.from || programme?.startDate || null;
  const to = filters.to || null;
  const today = todayISO();
  const scope = patientScopeSql(filters, programme);

  const patientRows = await db
    .select({
      id: patients.id,
      ageYears: patients.ageYears,
      sex: patients.sex,
      district: patients.district,
      conditions: patients.conditions,
      createdAt: patients.createdAt,
      status: patients.status,
    })
    .from(patients)
    .where(scope);

  const patientIds = patientRows.map((row) => row.id);
  const patientById = Object.fromEntries(patientRows.map((row) => [row.id, row]));

  const beneficiaries = patientRows.filter((row) =>
    inPeriod(row.createdAt?.toISOString?.() ?? String(row.createdAt), from, to),
  );

  const assessmentFilters: SQL[] = [inArray(assessments.patientId, patientIds)];
  if (from) assessmentFilters.push(gte(assessments.assessmentDate, from));
  if (to) assessmentFilters.push(lte(assessments.assessmentDate, to));
  const assessmentRows = patientIds.length
    ? await db
        .select({
          id: assessments.id,
          patientId: assessments.patientId,
          assessmentDate: assessments.assessmentDate,
          muacCm: assessments.muacCm,
          status: assessments.status,
        })
        .from(assessments)
        .where(and(...assessmentFilters))
    : [];

  const childScreenings = assessmentRows.filter((row) => {
    const patient = patientById[row.patientId];
    return isChildBeneficiary(patient?.ageYears);
  });

  let sam = 0;
  let mam = 0;
  const malnourishedPatientIds = new Set<string>();
  for (const row of assessmentRows) {
    const age = patientById[row.patientId]?.ageYears;
    const muac = row.muacCm;
    if (muac == null) continue;
    if (age == null || age < 5) {
      if (muac < 11.5) {
        sam += 1;
        malnourishedPatientIds.add(row.patientId);
      } else if (muac < 12.5) {
        mam += 1;
        malnourishedPatientIds.add(row.patientId);
      }
    } else if (isMalnutritionMuac(muac, age)) {
      malnourishedPatientIds.add(row.patientId);
    }
  }

  let diagnosisOrCondition = 0;
  for (const patient of patientRows) {
    const conditions = (patient.conditions ?? [])
      .map((value) => String(value).toLowerCase())
      .join(" ");
    if (
      /malnutr|sam\b|mam\b|wasting|stunting|underweight|kwashiorkor|marasmus/.test(
        conditions,
      )
    ) {
      if (!malnourishedPatientIds.has(patient.id)) diagnosisOrCondition += 1;
      malnourishedPatientIds.add(patient.id);
    }
  }

  const interventionFilters: SQL[] = [
    inArray(interventions.patientId, patientIds),
  ];
  if (from) interventionFilters.push(gte(interventions.interventionDate, from));
  if (to) interventionFilters.push(lte(interventions.interventionDate, to));
  const interventionRows = patientIds.length
    ? await db
        .select({
          id: interventions.id,
          patientId: interventions.patientId,
          interventionDate: interventions.interventionDate,
          status: interventions.status,
        })
        .from(interventions)
        .where(and(...interventionFilters))
    : [];

  const interventionPatientIds = new Set(
    interventionRows.map((row) => row.patientId),
  );

  const appointmentRows = patientIds.length
    ? await db
        .select({
          id: appointments.id,
          patientId: appointments.patientId,
          scheduledFor: appointments.scheduledFor,
          status: appointments.status,
        })
        .from(appointments)
        .where(inArray(appointments.patientId, patientIds))
    : [];

  const followupsCompleted = appointmentRows.filter(
    (row) =>
      row.status === "completed" &&
      inPeriod(row.scheduledFor, from, to),
  );
  const followupsOverdue = appointmentRows.filter(
    (row) =>
      row.status === "scheduled" &&
      row.scheduledFor.slice(0, 10) < today &&
      (!from || row.scheduledFor.slice(0, 10) >= from) &&
      (!to || row.scheduledFor.slice(0, 10) <= to),
  );
  const appointmentsScheduled = appointmentRows.filter(
    (row) =>
      row.status === "scheduled" && inPeriod(row.scheduledFor, from, to),
  );

  const actuals: Record<ProgrammeMetricKey, number> = {
    beneficiaries_registered: beneficiaries.length,
    children_screened: new Set(childScreenings.map((row) => row.patientId)).size,
    malnutrition_cases: malnourishedPatientIds.size,
    interventions: interventionPatientIds.size,
    followups_completed: followupsCompleted.length,
    followups_overdue: followupsOverdue.length,
  };

  let targets: ProgrammeTargetRow[] = [];
  if (programme) {
    targets = await db
      .select()
      .from(programmeTargets)
      .where(eq(programmeTargets.programmeId, programme.id));
    // Prefer targets whose period overlaps the report window when dates exist
    targets = targets.filter((target) => {
      if (!from && !to) return true;
      if (target.periodStart && to && target.periodStart > to) return false;
      if (target.periodEnd && from && target.periodEnd < from) return false;
      return true;
    });
  }

  const targetByKey = Object.fromEntries(
    targets.map((target) => [target.metricKey, target]),
  ) as Partial<Record<ProgrammeMetricKey, ProgrammeTargetRow>>;

  const kpis = PROGRAMME_METRIC_KEYS.map((key) => {
    const targetRow = targetByKey[key];
    const actual = actuals[key];
    const target = targetRow ? Number(targetRow.targetValue) : null;
    return {
      key,
      label: targetRow?.label || PROGRAMME_METRIC_LABELS[key],
      actual,
      target,
      achievement_percent: achievementPercent(actual, target),
      unit: targetRow?.unit || "count",
    };
  });

  const monthly_registrations = bucketByMonth(
    beneficiaries.map((row) => row.createdAt?.toISOString?.() ?? String(row.createdAt)),
  );
  const monthly_screenings = bucketByMonth(
    childScreenings.map((row) => row.assessmentDate),
  );

  const screenedPatientIds = new Set(
    childScreenings.map((row) => row.patientId),
  );

  type Bucket = {
    key: string;
    label: string;
    beneficiaries: number;
    children_screened: number;
    malnutrition_cases: number;
    interventions: number;
  };
  const emptyBucket = (key: string, label: string): Bucket => ({
    key,
    label,
    beneficiaries: 0,
    children_screened: 0,
    malnutrition_cases: 0,
    interventions: 0,
  });

  const bySex = new Map<string, Bucket>();
  const byAge = new Map<string, Bucket>();
  const byDistrict = new Map<string, Bucket>();

  const bump = (
    map: Map<string, Bucket>,
    key: string,
    label: string,
    field: keyof Omit<Bucket, "key" | "label">,
  ) => {
    const current = map.get(key) ?? emptyBucket(key, label);
    current[field] += 1;
    map.set(key, current);
  };

  for (const row of beneficiaries) {
    const sexKey = (row.sex || "unknown").toLowerCase();
    bump(
      bySex,
      sexKey,
      sexKey === "male" ? "Male" : sexKey === "female" ? "Female" : "Not stated",
      "beneficiaries",
    );
    const ageKey = ageBandKey(row.ageYears);
    bump(byAge, ageKey, AGE_BAND_LABELS[ageKey] ?? ageKey, "beneficiaries");
    const districtKey = row.district?.trim() || "unknown";
    bump(
      byDistrict,
      districtKey.toLowerCase(),
      districtKey === "unknown" ? "District unknown" : districtKey,
      "beneficiaries",
    );
  }

  for (const patientId of screenedPatientIds) {
    const patient = patientById[patientId];
    if (!patient) continue;
    const sexKey = (patient.sex || "unknown").toLowerCase();
    bump(
      bySex,
      sexKey,
      sexKey === "male" ? "Male" : sexKey === "female" ? "Female" : "Not stated",
      "children_screened",
    );
    const ageKey = ageBandKey(patient.ageYears);
    bump(byAge, ageKey, AGE_BAND_LABELS[ageKey] ?? ageKey, "children_screened");
    const districtKey = patient.district?.trim() || "unknown";
    bump(
      byDistrict,
      districtKey.toLowerCase(),
      districtKey === "unknown" ? "District unknown" : districtKey,
      "children_screened",
    );
  }

  for (const patientId of malnourishedPatientIds) {
    const patient = patientById[patientId];
    if (!patient) continue;
    const sexKey = (patient.sex || "unknown").toLowerCase();
    bump(
      bySex,
      sexKey,
      sexKey === "male" ? "Male" : sexKey === "female" ? "Female" : "Not stated",
      "malnutrition_cases",
    );
    const ageKey = ageBandKey(patient.ageYears);
    bump(
      byAge,
      ageKey,
      AGE_BAND_LABELS[ageKey] ?? ageKey,
      "malnutrition_cases",
    );
    const districtKey = patient.district?.trim() || "unknown";
    bump(
      byDistrict,
      districtKey.toLowerCase(),
      districtKey === "unknown" ? "District unknown" : districtKey,
      "malnutrition_cases",
    );
  }

  for (const patientId of interventionPatientIds) {
    const patient = patientById[patientId];
    if (!patient) continue;
    const sexKey = (patient.sex || "unknown").toLowerCase();
    bump(
      bySex,
      sexKey,
      sexKey === "male" ? "Male" : sexKey === "female" ? "Female" : "Not stated",
      "interventions",
    );
    const ageKey = ageBandKey(patient.ageYears);
    bump(byAge, ageKey, AGE_BAND_LABELS[ageKey] ?? ageKey, "interventions");
    const districtKey = patient.district?.trim() || "unknown";
    bump(
      byDistrict,
      districtKey.toLowerCase(),
      districtKey === "unknown" ? "District unknown" : districtKey,
      "interventions",
    );
  }

  return {
    as_of: today,
    period: { from, to },
    filters: {
      programme_id: programme?.id ?? filters.programmeId ?? null,
      clinic_id: filters.clinicId || programme?.clinicId || null,
      district: filters.district || programme?.district || null,
    },
    programme: programme ? serializeProgramme(programme) : null,
    kpis,
    charts: {
      monthly_registrations,
      monthly_screenings,
      target_vs_actual: kpis
        .filter((kpi) => kpi.target != null && kpi.target > 0)
        .map((kpi) => ({
          metric: kpi.label,
          actual: kpi.actual,
          target: kpi.target as number,
        })),
    },
    activities: {
      assessments_completed: assessmentRows.filter(
        (row) => row.status !== "draft",
      ).length,
      interventions_logged: interventionRows.length,
      appointments_completed: followupsCompleted.length,
      appointments_scheduled: appointmentsScheduled.length,
    },
    malnutrition_breakdown: {
      sam_muac: sam,
      mam_muac: mam,
      diagnosis_or_condition: diagnosisOrCondition,
    },
    disaggregation: {
      by_sex: [...bySex.values()].sort((a, b) => a.label.localeCompare(b.label)),
      by_age: [...byAge.values()].sort((a, b) => a.key.localeCompare(b.key)),
      by_district: [...byDistrict.values()].sort((a, b) =>
        a.label.localeCompare(b.label),
      ),
    },
  };
}

function bucketByMonth(dates: string[]) {
  const counts = new Map<string, number>();
  for (const raw of dates) {
    if (!raw) continue;
    const key = String(raw).slice(0, 7);
    if (!/^\d{4}-\d{2}$/.test(key)) continue;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return [...counts.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, count]) => ({ date, count }));
}

export function canAccessProgrammes(role: string | null | undefined, isAdmin: boolean) {
  if (isAdmin) return true;
  return role === "clinic_admin" || role === "professional" || role === "admin";
}
