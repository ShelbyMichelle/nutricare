import type {
  AthleteProfile,
  AthleteSession,
} from "@/lib/athlete-profile";

export type LabValue = {
  name: string;
  value?: string;
  unit?: string;
  date?: string;
  reference_range?: string;
  comment?: string;
};

export type StructuredGoal = {
  id: string;
  text: string;
  metric?: string | null;
  target?: string | null;
  timeframe?: string | null;
};

export type GoalOutcome = {
  goal_id: string;
  status: "met" | "partially_met" | "not_met" | "ongoing" | string;
  note?: string | null;
};

export type Assessment = {
  id: string;
  patient_id: string;
  assessment_date: string;
  weight_kg?: number | null;
  height_cm?: number | null;
  length_cm?: number | null;
  bmi?: number | null;
  muac_cm?: number | null;
  head_circumference_cm?: number | null;
  waist_cm?: number | null;
  hip_cm?: number | null;
  triceps_skinfold_mm?: number | null;
  subscapular_skinfold_mm?: number | null;
  usual_weight_kg?: number | null;
  previous_weight_kg?: number | null;
  percent_weight_change?: number | null;
  weight_history?: string | null;
  reason_for_visit?: string | null;
  medical_history?: string | null;
  medical_diagnosis?: string | null;
  symptoms?: string | null;
  clinical_findings?: string | null;
  medications?: string | null;
  labs?: LabValue[] | null;
  appetite?: string | null;
  allergies?: string | null;
  preferences?: string | null;
  food_availability?: string | null;
  dietary_recall?: string | null;
  usual_intake?: string | null;
  food_frequency?: string | null;
  dietary_restrictions?: string | null;
  feeding_difficulties?: string | null;
  nfpe_findings?: string | null;
  social_context?: string | null;
  supplements?: string | null;
  athlete_session?: AthleteSession | null;
  notes?: string | null;
  /** draft | completed */
  status?: string | null;
};

export type NutritionDiagnosis = {
  id: string;
  patient_id: string;
  assessment_id?: string | null;
  domain?: string | null;
  problem?: string | null;
  etiology?: string | null;
  signs?: string | null;
  statement?: string | null;
  status?: string | null;
  diagnosed_on?: string | null;
  resolved_on?: string | null;
};

export type Intervention = {
  id: string;
  patient_id: string;
  diagnosis_id?: string | null;
  intervention_date: string;
  goals?: string | null;
  goals_structured?: StructuredGoal[] | null;
  energy_kcal?: number | null;
  protein_g?: number | null;
  carb_g?: number | null;
  fat_g?: number | null;
  fluid_ml?: number | null;
  calculation_notes?: string | null;
  counselling_notes?: string | null;
  meal_plan?: string | null;
  exchanges?: string | null;
  education_topics?: string | null;
  feeding_plan?: string | null;
  referral?: string | null;
  responsible?: string | null;
  follow_up_plan?: string | null;
  review_date?: string | null;
  status?: string | null;
};

export type MonitoringRecord = {
  id: string;
  patient_id: string;
  intervention_id?: string | null;
  observation_date: string;
  weight_kg?: number | null;
  height_cm?: number | null;
  bmi?: number | null;
  muac_cm?: number | null;
  energy_intake_kcal?: number | null;
  protein_intake_g?: number | null;
  energy_adequacy_percent?: number | null;
  protein_adequacy_percent?: number | null;
  clinical_note?: string | null;
  adverse_events?: string | null;
};

export type Evaluation = {
  id: string;
  patient_id: string;
  intervention_id?: string | null;
  evaluation_date: string;
  outcome?: string | null;
  goal_outcomes?: GoalOutcome[] | null;
  summary?: string | null;
  barriers?: string | null;
  intervention_changes?: string | null;
  next_steps?: string | null;
  next_review_date?: string | null;
};

export type PatientRecords = {
  assessments: Assessment[];
  diagnoses: NutritionDiagnosis[];
  interventions: Intervention[];
  monitoring: MonitoringRecord[];
  evaluations: Evaluation[];
};

export type AdimePatient = {
  baseline_weight_kg?: number | null;
  baseline_height_cm?: number | null;
  age_years?: number | null;
  dob?: string | null;
  gestational_age_weeks?: number | null;
  sex?: string | null;
  conditions?: string[] | null;
  athlete_profile?: AthleteProfile | null;
};
