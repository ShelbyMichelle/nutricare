/** Shared metric keys for NGO programme dashboards and donor reports. */

export const PROGRAMME_METRIC_KEYS = [
  "beneficiaries_registered",
  "children_screened",
  "malnutrition_cases",
  "interventions",
  "followups_completed",
  "followups_overdue",
] as const;

export type ProgrammeMetricKey = (typeof PROGRAMME_METRIC_KEYS)[number];

export const PROGRAMME_METRIC_LABELS: Record<ProgrammeMetricKey, string> = {
  beneficiaries_registered: "Beneficiaries registered",
  children_screened: "Children screened",
  malnutrition_cases: "Malnutrition cases identified",
  interventions: "Beneficiaries receiving interventions",
  followups_completed: "Follow-up visits completed",
  followups_overdue: "Follow-ups overdue",
};

export const REPORT_TYPES = [
  {
    value: "programme_performance",
    label: "Programme performance summary",
  },
  {
    value: "screening_nutrition",
    label: "Screening & nutrition indicators",
  },
  {
    value: "activities_followup",
    label: "Activities & follow-up caseload",
  },
  {
    value: "donor_pack",
    label: "Full donor pack (all sections)",
  },
] as const;

export type ReportType = (typeof REPORT_TYPES)[number]["value"];

export function isMalnutritionMuac(muacCm: number | null | undefined, ageYears?: number | null) {
  if (muacCm == null || !Number.isFinite(muacCm)) return false;
  // Under-5 / child MUAC cut-offs (WHO/UNICEF): MAM+SAM < 12.5 cm
  if (ageYears == null || ageYears < 5) return muacCm < 12.5;
  // Adult/PLW screening threshold commonly used in CMAM
  return muacCm < 21;
}

export function isChildBeneficiary(ageYears: number | null | undefined) {
  return ageYears != null && ageYears < 5;
}

export function achievementPercent(actual: number, target: number | null | undefined) {
  if (target == null || !(target > 0)) return null;
  return Math.round((actual / target) * 1000) / 10;
}

/** Client/server-shared shape for programme dashboards and exports. */
export type ProgrammeKpiSnapshot = {
  as_of: string;
  period: { from: string | null; to: string | null };
  filters: {
    programme_id: string | null;
    clinic_id: string | null;
    district: string | null;
  };
  programme: {
    id: string;
    name: string;
    organization_name: string | null;
    clinic_id: string | null;
    district: string | null;
    challenges: string | null;
    recommendations: string | null;
  } | null;
  kpis: Array<{
    key: ProgrammeMetricKey;
    label: string;
    actual: number;
    target: number | null;
    achievement_percent: number | null;
    unit: string;
  }>;
  charts: {
    monthly_registrations: Array<{ date: string; count: number }>;
    monthly_screenings: Array<{ date: string; count: number }>;
    target_vs_actual: Array<{
      metric: string;
      actual: number;
      target: number;
    }>;
  };
  activities: {
    assessments_completed: number;
    interventions_logged: number;
    appointments_completed: number;
    appointments_scheduled: number;
  };
  malnutrition_breakdown: {
    sam_muac: number;
    mam_muac: number;
    diagnosis_or_condition: number;
  };
  /** DHIS2-style disaggregation for programme dashboards. */
  disaggregation: {
    by_sex: Array<{
      key: string;
      label: string;
      beneficiaries: number;
      children_screened: number;
      malnutrition_cases: number;
      interventions: number;
    }>;
    by_age: Array<{
      key: string;
      label: string;
      beneficiaries: number;
      children_screened: number;
      malnutrition_cases: number;
      interventions: number;
    }>;
    by_district: Array<{
      key: string;
      label: string;
      beneficiaries: number;
      children_screened: number;
      malnutrition_cases: number;
      interventions: number;
    }>;
  };
};

export function ageBandKey(ageYears: number | null | undefined) {
  if (ageYears == null || !Number.isFinite(ageYears)) return "unknown";
  if (ageYears < 5) return "u5";
  if (ageYears < 15) return "5_14";
  if (ageYears < 50) return "15_49";
  return "50_plus";
}

export const AGE_BAND_LABELS: Record<string, string> = {
  u5: "Under 5 years",
  "5_14": "5–14 years",
  "15_49": "15–49 years",
  "50_plus": "50+ years",
  unknown: "Age unknown",
};
