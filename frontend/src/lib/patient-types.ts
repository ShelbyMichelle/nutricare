import type { PatientRecords } from "@/lib/adime-types";
import type { AthleteProfile } from "@/lib/athlete-profile";
import type { HealthFocus } from "@/lib/nav";

export type Patient = {
  id: string;
  mrn?: string | null;
  full_name: string;
  sex?: string | null;
  dob?: string | null;
  age_years?: number | null;
  gestational_age_weeks?: number | null;
  phone?: string | null;
  guardian?: string | null;
  district?: string | null;
  clinic_id?: string | null;
  clinic_name?: string | null;
  patient_user_email?: string | null;
  baseline_weight_kg?: number | null;
  baseline_height_cm?: number | null;
  conditions?: string[] | null;
  athlete_profile?: AthleteProfile | null;
  notes?: string | null;
  status?: string | null;
  consent_shared?: boolean | null;
  consent_date?: string | null;
  dietitian_name?: string | null;
  dietitian_email?: string | null;
  created_date?: string | null;
  created_at?: string | Date | null;
  updated_at?: string | Date | null;
};

export type CarePlan = {
  id: string;
  patient_id: string;
  patient_user_email?: string | null;
  title: string;
  dietitian_name?: string | null;
  condition?: string | null;
  energy_target_kcal?: number | null;
  protein_target_g?: number | null;
  fluid_target_ml?: number | null;
  meal_plan?: string | null;
  instructions?: string | null;
  next_review_date?: string | null;
  shared?: boolean | null;
  shared_at?: string | null;
  created_date?: string | null;
  created_at?: string | null;
};

export type Appointment = {
  id: string;
  patient_id?: string | null;
  patient_user_email?: string | null;
  patient_name?: string | null;
  clinician_name?: string | null;
  scheduled_for: string;
  title: string;
  mode?: string | null;
  status?: string | null;
  notes?: string | null;
  reminder_sent_at?: string | null;
  confirmation_sent_at?: string | null;
};

export type WorkspaceProfile = {
  id: string;
  user_id: number;
  user_email: string;
  role_selected: string;
  health_focus?: HealthFocus[] | null;
  health_focus_other?: string | null;
  full_name?: string | null;
  phone?: string | null;
  clinic_id?: string | null;
  clinic_name?: string | null;
  district?: string | null;
  professional_title?: string | null;
  license_number?: string | null;
  supervisor_name?: string | null;
  consent_privacy?: boolean | null;
  consent_date?: string | null;
  consent_version?: string | null;
  onboarded?: boolean | null;
};

export type { PatientRecords };
