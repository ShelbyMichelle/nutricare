import type {
  AppointmentRow,
  CarePlanRow,
  PatientRow,
  UserProfile,
} from "@/lib/schema";

export function serializePatient(row: PatientRow) {
  return {
    id: row.id,
    mrn: row.mrn,
    full_name: row.fullName,
    sex: row.sex,
    dob: row.dob,
    age_years: row.ageYears,
    gestational_age_weeks: row.gestationalAgeWeeks,
    phone: row.phone,
    guardian: row.guardian,
    district: row.district,
    clinic_id: row.clinicId,
    clinic_name: row.clinicName,
    patient_user_email: row.patientUserEmail,
    baseline_weight_kg: row.baselineWeightKg,
    baseline_height_cm: row.baselineHeightCm,
    conditions: row.conditions,
    athlete_profile: row.athleteProfile ?? {},
    notes: row.notes,
    status: row.status,
    consent_shared: row.consentShared,
    consent_date: row.consentDate,
    dietitian_name: row.dietitianName,
    dietitian_email: row.dietitianEmail,
    created_date: row.createdAt?.toISOString?.() ?? row.createdAt,
    created_at: row.createdAt,
    updated_at: row.updatedAt,
  };
}

export function serializeCarePlan(row: CarePlanRow) {
  return {
    id: row.id,
    patient_id: row.patientId,
    patient_user_email: row.patientUserEmail,
    title: row.title,
    dietitian_name: row.dietitianName,
    condition: row.condition,
    energy_target_kcal: row.energyTargetKcal,
    protein_target_g: row.proteinTargetG,
    fluid_target_ml: row.fluidTargetMl,
    meal_plan: row.mealPlan,
    instructions: row.instructions,
    next_review_date: row.nextReviewDate,
    shared: row.shared,
    shared_at: row.sharedAt?.toISOString() ?? null,
    created_date: row.createdAt.toISOString(),
    created_at: row.createdAt,
    updated_at: row.updatedAt,
  };
}

export function serializeAppointment(row: AppointmentRow) {
  return {
    id: row.id,
    patient_id: row.patientId,
    patient_user_email: row.patientUserEmail,
    patient_name: row.patientName,
    clinician_name: row.clinicianName,
    scheduled_for: row.scheduledFor,
    title: row.title,
    mode: row.mode,
    status: row.status,
    notes: row.notes,
    reminder_sent_at: row.reminderSentAt?.toISOString?.() ?? row.reminderSentAt ?? null,
    confirmation_sent_at:
      row.confirmationSentAt?.toISOString?.() ?? row.confirmationSentAt ?? null,
    created_at: row.createdAt,
    updated_at: row.updatedAt,
  };
}

export function serializeProfile(row: UserProfile) {
  return {
    id: row.id,
    user_id: row.userId,
    user_email: row.userEmail,
    role_selected: row.roleSelected,
    health_focus: row.healthFocus,
    health_focus_other: row.healthFocusOther,
    full_name: row.fullName,
    phone: row.phone,
    clinic_id: row.clinicId,
    clinic_name: row.clinicName,
    district: row.district,
    professional_title: row.professionalTitle,
    license_number: row.licenseNumber,
    supervisor_name: row.supervisorName,
    consent_privacy: row.consentPrivacy,
    consent_date: row.consentDate,
    consent_version: row.consentVersion,
    onboarded: row.onboarded,
    created_at: row.createdAt,
    updated_at: row.updatedAt,
  };
}
