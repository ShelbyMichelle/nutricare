import { and, asc, desc, eq, inArray, or, sql, type SQL } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { writeAuditLog } from "@/lib/audit.server";
import { jsonError } from "@/lib/api-error";
import { isUnauthorizedResponse } from "@/lib/auth-middleware";
import { AthleteProfileSchema } from "@/lib/athlete-profile";
import {
  ensureClinicFromName,
  getClinicById,
} from "@/lib/clinic-tenancy";
import { db } from "@/lib/db";
import {
  getViewableClinicIds,
  getWorkspaceProfile,
  isAdminUser,
} from "@/lib/patient-access";
import { ageFromDob } from "@/lib/format";
import { serializePatient } from "@/lib/patient-serialize";
import { requirePremiumRoute } from "@/lib/subscription-access";
import { patients } from "@/lib/schema";

const CreateSchema = z.object({
  mrn: z.string().min(1),
  full_name: z.string().min(1),
  sex: z.string().optional(),
  dob: z.string().optional(),
  age_years: z.number().optional(),
  gestational_age_weeks: z.number().nullable().optional(),
  phone: z.string().optional(),
  guardian: z.string().optional(),
  district: z.string().optional(),
  clinic_id: z.string().nullable().optional(),
  clinic_name: z.string().optional(),
  patient_user_email: z.string().optional(),
  baseline_weight_kg: z.number().optional(),
  baseline_height_cm: z.number().optional(),
  conditions: z.array(z.string()).optional(),
  athlete_profile: AthleteProfileSchema.optional(),
  notes: z.string().optional(),
  status: z.string().optional(),
  consent_shared: z.boolean().optional(),
  consent_date: z.string().optional(),
  dietitian_name: z.string().optional(),
  dietitian_email: z.string().optional(),
});

export async function GET(request: NextRequest) {
  try {
    const auth = await requirePremiumRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;

    const admin = await isAdminUser(auth.userId);
    const viewableClinicIds = admin
      ? []
      : await getViewableClinicIds(auth.userId);
    const sort = request.nextUrl.searchParams.get("sort") ?? "-created_at";
    const requestedOwner = request.nextUrl.searchParams.get("dietitian_email");
    const status = request.nextUrl.searchParams.get("status");
    if (
      !admin &&
      requestedOwner &&
      requestedOwner.toLowerCase() !== auth.email.toLowerCase()
    ) {
      return NextResponse.json({ detail: "Forbidden" }, { status: 403 });
    }

    const filters: SQL[] = [];
    if (!admin) {
      const ownership = sql`lower(${patients.dietitianEmail}) = ${auth.email.toLowerCase()}`;
      const selfLink = sql`lower(${patients.patientUserEmail}) = ${auth.email.toLowerCase()}`;
      if (viewableClinicIds.length) {
        filters.push(
          or(
            ownership,
            selfLink,
            inArray(patients.clinicId, viewableClinicIds),
          )!,
        );
      } else {
        filters.push(or(ownership, selfLink)!);
      }
    } else if (requestedOwner) {
      filters.push(
        sql`lower(${patients.dietitianEmail}) = ${requestedOwner.toLowerCase()}`,
      );
    }
    if (status) filters.push(eq(patients.status, status));

    const order = sort.startsWith("-")
      ? desc(patients.createdAt)
      : asc(patients.createdAt);
    const rows = await db
      .select()
      .from(patients)
      .where(filters.length ? and(...filters) : undefined)
      .orderBy(order);
    return NextResponse.json({ items: rows.map(serializePatient) });
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requirePremiumRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;
    const payload = CreateSchema.parse(await request.json());
    const profile = await getWorkspaceProfile(auth.userId);

    let clinicId = payload.clinic_id ?? profile?.clinicId ?? null;
    let clinicName = payload.clinic_name ?? profile?.clinicName ?? null;

    if (clinicId) {
      const clinic = await getClinicById(clinicId);
      if (clinic) {
        clinicName = clinic.name;
      } else {
        clinicId = null;
      }
    } else if (clinicName) {
      const clinic = await ensureClinicFromName({
        name: clinicName,
        district: payload.district ?? null,
      });
      if (clinic) {
        clinicId = clinic.id;
        clinicName = clinic.name;
      }
    }

    const [row] = await db
      .insert(patients)
      .values({
        id: crypto.randomUUID(),
        mrn: payload.mrn,
        fullName: payload.full_name,
        sex: payload.sex,
        dob: payload.dob,
        ageYears:
          payload.age_years ??
          ageFromDob(payload.dob) ??
          undefined,
        gestationalAgeWeeks: payload.gestational_age_weeks ?? null,
        phone: payload.phone,
        guardian: payload.guardian,
        district: payload.district,
        clinicId,
        clinicName,
        patientUserEmail: payload.patient_user_email,
        baselineWeightKg: payload.baseline_weight_kg,
        baselineHeightCm: payload.baseline_height_cm,
        conditions: payload.conditions ?? [],
        athleteProfile: payload.athlete_profile ?? {},
        notes: payload.notes,
        status: payload.status ?? "active",
        consentShared: payload.consent_shared ?? false,
        consentDate: payload.consent_date,
        dietitianName: payload.dietitian_name,
        dietitianEmail: auth.email,
      })
      .returning();
    await writeAuditLog({
      actorEmail: auth.email,
      action: "patient.create",
      targetType: "Patient",
      targetLabel: row.mrn,
      details: row.id,
    });
    return NextResponse.json(serializePatient(row), { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
