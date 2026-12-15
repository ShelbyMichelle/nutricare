CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  hashed_password TEXT,
  full_name TEXT,
  google_id TEXT UNIQUE,
  avatar_url TEXT,
  role TEXT NOT NULL DEFAULT 'user',
  session_version INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE users ADD COLUMN IF NOT EXISTS role TEXT NOT NULL DEFAULT 'user';
ALTER TABLE users ADD COLUMN IF NOT EXISTS session_version INTEGER NOT NULL DEFAULT 0;

CREATE UNIQUE INDEX IF NOT EXISTS users_email_unique ON users (email);
CREATE UNIQUE INDEX IF NOT EXISTS users_google_id_unique ON users (google_id);

CREATE TABLE IF NOT EXISTS password_reset_tokens (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS password_reset_tokens_user_id_idx
  ON password_reset_tokens (user_id);
CREATE UNIQUE INDEX IF NOT EXISTS password_reset_tokens_token_hash_unique
  ON password_reset_tokens (token_hash);

CREATE TABLE IF NOT EXISTS foods (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  english_name TEXT,
  food_code TEXT,
  local_names TEXT,
  regional_names TEXT,
  food_group TEXT DEFAULT 'miscellaneous',
  preparation_state TEXT DEFAULT 'not_stated',
  description TEXT,
  edible_portion_percent DOUBLE PRECISION,
  density_g_per_ml DOUBLE PRECISION,
  household_measure TEXT,
  serving_size_g DOUBLE PRECISION,
  provenance TEXT DEFAULT 'local_extension',
  data_quality TEXT DEFAULT 'user_entered',
  dataset_edition TEXT,
  dataset_version TEXT,
  source TEXT,
  source_url TEXT,
  reference TEXT,
  year INTEGER,
  seasonality TEXT,
  market_price_mwk_per_kg DOUBLE PRECISION,
  market_price_source TEXT,
  market_price_date TEXT,
  notes TEXT,
  image_url TEXT,
  image_credit TEXT,
  verified BOOLEAN NOT NULL DEFAULT FALSE,
  verified_by TEXT,
  verified_at TIMESTAMPTZ,
  revision INTEGER NOT NULL DEFAULT 1,
  nutrients JSONB NOT NULL DEFAULT '{}'::jsonb,
  nutrient_qualifiers JSONB NOT NULL DEFAULT '{}'::jsonb,
  nutrient_origins JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE foods ADD COLUMN IF NOT EXISTS english_name TEXT;
ALTER TABLE foods ADD COLUMN IF NOT EXISTS food_code TEXT;
ALTER TABLE foods ADD COLUMN IF NOT EXISTS local_names TEXT;
ALTER TABLE foods ADD COLUMN IF NOT EXISTS regional_names TEXT;
ALTER TABLE foods ADD COLUMN IF NOT EXISTS food_group TEXT DEFAULT 'miscellaneous';
ALTER TABLE foods ADD COLUMN IF NOT EXISTS preparation_state TEXT DEFAULT 'not_stated';
ALTER TABLE foods ADD COLUMN IF NOT EXISTS description TEXT;
ALTER TABLE foods ADD COLUMN IF NOT EXISTS edible_portion_percent DOUBLE PRECISION;
ALTER TABLE foods ADD COLUMN IF NOT EXISTS density_g_per_ml DOUBLE PRECISION;
ALTER TABLE foods ADD COLUMN IF NOT EXISTS household_measure TEXT;
ALTER TABLE foods ADD COLUMN IF NOT EXISTS serving_size_g DOUBLE PRECISION;
ALTER TABLE foods ADD COLUMN IF NOT EXISTS provenance TEXT DEFAULT 'local_extension';
ALTER TABLE foods ADD COLUMN IF NOT EXISTS data_quality TEXT DEFAULT 'user_entered';
ALTER TABLE foods ADD COLUMN IF NOT EXISTS dataset_edition TEXT;
ALTER TABLE foods ADD COLUMN IF NOT EXISTS dataset_version TEXT;
ALTER TABLE foods ADD COLUMN IF NOT EXISTS source TEXT;
ALTER TABLE foods ADD COLUMN IF NOT EXISTS source_url TEXT;
ALTER TABLE foods ADD COLUMN IF NOT EXISTS reference TEXT;
ALTER TABLE foods ADD COLUMN IF NOT EXISTS year INTEGER;
ALTER TABLE foods ADD COLUMN IF NOT EXISTS seasonality TEXT;
ALTER TABLE foods ADD COLUMN IF NOT EXISTS market_price_mwk_per_kg DOUBLE PRECISION;
ALTER TABLE foods ADD COLUMN IF NOT EXISTS market_price_source TEXT;
ALTER TABLE foods ADD COLUMN IF NOT EXISTS market_price_date TEXT;
ALTER TABLE foods ADD COLUMN IF NOT EXISTS notes TEXT;
ALTER TABLE foods ADD COLUMN IF NOT EXISTS image_url TEXT;
ALTER TABLE foods ADD COLUMN IF NOT EXISTS image_credit TEXT;
ALTER TABLE foods ADD COLUMN IF NOT EXISTS verified BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE foods ADD COLUMN IF NOT EXISTS verified_by TEXT;
ALTER TABLE foods ADD COLUMN IF NOT EXISTS verified_at TIMESTAMPTZ;
ALTER TABLE foods ADD COLUMN IF NOT EXISTS revision INTEGER NOT NULL DEFAULT 1;
ALTER TABLE foods ADD COLUMN IF NOT EXISTS nutrient_qualifiers JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE foods ADD COLUMN IF NOT EXISTS nutrient_origins JSONB NOT NULL DEFAULT '{}'::jsonb;

CREATE TABLE IF NOT EXISTS food_portions (
  id TEXT PRIMARY KEY,
  food_id TEXT NOT NULL REFERENCES foods(id) ON DELETE CASCADE,
  food_name TEXT,
  label TEXT NOT NULL,
  measure TEXT,
  unit_type TEXT,
  grams DOUBLE PRECISION NOT NULL,
  source TEXT,
  verified BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE food_portions ADD COLUMN IF NOT EXISTS food_name TEXT;
ALTER TABLE food_portions ADD COLUMN IF NOT EXISTS measure TEXT;
ALTER TABLE food_portions ADD COLUMN IF NOT EXISTS unit_type TEXT;
ALTER TABLE food_portions ADD COLUMN IF NOT EXISTS source TEXT;
ALTER TABLE food_portions ADD COLUMN IF NOT EXISTS verified BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE food_portions ALTER COLUMN grams TYPE DOUBLE PRECISION USING grams::double precision;

CREATE INDEX IF NOT EXISTS food_portions_food_id_idx ON food_portions (food_id);

CREATE TABLE IF NOT EXISTS food_revisions (
  id TEXT PRIMARY KEY,
  food_id TEXT NOT NULL REFERENCES foods(id) ON DELETE CASCADE,
  food_name TEXT,
  food_code TEXT,
  changed_by_email TEXT,
  change_note TEXT,
  previous JSONB NOT NULL DEFAULT '[]'::jsonb,
  dataset_edition TEXT,
  dataset_version TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS food_revisions_food_id_idx ON food_revisions (food_id);
CREATE INDEX IF NOT EXISTS food_revisions_created_at_idx ON food_revisions (created_at);

CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY,
  actor_email TEXT,
  actor_role TEXT,
  action TEXT NOT NULL,
  target_type TEXT,
  target_label TEXT,
  details TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS audit_logs_created_at_idx ON audit_logs (created_at);

CREATE TABLE IF NOT EXISTS reference_standards (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  applies_to TEXT,
  source TEXT NOT NULL,
  source_url TEXT,
  notes TEXT,
  values JSONB NOT NULL DEFAULT '[]'::jsonb,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS dietary_assessments (
  id TEXT PRIMARY KEY,
  patient_id TEXT NOT NULL,
  method TEXT NOT NULL DEFAULT 'recall_24h',
  recall_date TEXT NOT NULL,
  entries JSONB NOT NULL DEFAULT '[]'::jsonb,
  frequency_notes TEXT,
  reference_standard_id TEXT,
  reference_name TEXT,
  reference_source TEXT,
  assumptions TEXT,
  notes TEXT,
  recorded_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE dietary_assessments ADD COLUMN IF NOT EXISTS original_entries JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE dietary_assessments ADD COLUMN IF NOT EXISTS corrected BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE dietary_assessments ADD COLUMN IF NOT EXISTS energy_target_kcal DOUBLE PRECISION;
ALTER TABLE dietary_assessments ADD COLUMN IF NOT EXISTS protein_target_g DOUBLE PRECISION;
ALTER TABLE dietary_assessments ADD COLUMN IF NOT EXISTS fluid_target_ml DOUBLE PRECISION;
ALTER TABLE dietary_assessments ADD COLUMN IF NOT EXISTS fluid_target_method TEXT DEFAULT 'none';

CREATE INDEX IF NOT EXISTS dietary_assessments_patient_id_idx
  ON dietary_assessments (patient_id);
CREATE INDEX IF NOT EXISTS dietary_assessments_recall_date_idx
  ON dietary_assessments (recall_date);

CREATE TABLE IF NOT EXISTS user_profiles (
  id TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  user_email TEXT NOT NULL,
  role_selected TEXT NOT NULL DEFAULT 'professional',
  health_focus JSONB NOT NULL DEFAULT '[]'::jsonb,
  health_focus_other TEXT,
  full_name TEXT,
  clinic_name TEXT,
  district TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE user_profiles ADD COLUMN IF NOT EXISTS clinic_id TEXT;
ALTER TABLE user_profiles ADD COLUMN IF NOT EXISTS clinic_name TEXT;
ALTER TABLE user_profiles ADD COLUMN IF NOT EXISTS district TEXT;
ALTER TABLE user_profiles ADD COLUMN IF NOT EXISTS phone TEXT;
ALTER TABLE user_profiles ADD COLUMN IF NOT EXISTS professional_title TEXT;
ALTER TABLE user_profiles ADD COLUMN IF NOT EXISTS license_number TEXT;
ALTER TABLE user_profiles ADD COLUMN IF NOT EXISTS supervisor_name TEXT;
ALTER TABLE user_profiles ADD COLUMN IF NOT EXISTS consent_privacy BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE user_profiles ADD COLUMN IF NOT EXISTS consent_date TEXT;
ALTER TABLE user_profiles ADD COLUMN IF NOT EXISTS consent_version TEXT;
ALTER TABLE user_profiles ADD COLUMN IF NOT EXISTS onboarded BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE user_profiles ADD COLUMN IF NOT EXISTS health_focus JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE user_profiles ADD COLUMN IF NOT EXISTS health_focus_other TEXT;
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'user_profiles'
      AND column_name = 'health_focus'
      AND data_type = 'text'
  ) THEN
    ALTER TABLE user_profiles
      ALTER COLUMN health_focus TYPE JSONB
      USING CASE
        WHEN NULLIF(BTRIM(health_focus), '') IS NULL THEN '[]'::jsonb
        ELSE jsonb_build_array(health_focus)
      END;
    ALTER TABLE user_profiles
      ALTER COLUMN health_focus SET DEFAULT '[]'::jsonb;
    ALTER TABLE user_profiles
      ALTER COLUMN health_focus SET NOT NULL;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS patients (
  id TEXT PRIMARY KEY,
  mrn TEXT NOT NULL,
  full_name TEXT NOT NULL,
  sex TEXT DEFAULT 'female',
  dob TEXT,
  age_years INTEGER,
  phone TEXT,
  guardian TEXT,
  district TEXT,
  clinic_id TEXT,
  clinic_name TEXT,
  patient_user_email TEXT,
  baseline_weight_kg DOUBLE PRECISION,
  baseline_height_cm DOUBLE PRECISION,
  conditions JSONB NOT NULL DEFAULT '[]'::jsonb,
  athlete_profile JSONB NOT NULL DEFAULT '{}'::jsonb,
  notes TEXT,
  status TEXT NOT NULL DEFAULT 'active',
  consent_shared BOOLEAN NOT NULL DEFAULT FALSE,
  consent_date TEXT,
  dietitian_name TEXT,
  dietitian_email TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE patients ADD COLUMN IF NOT EXISTS athlete_profile JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE patients ADD COLUMN IF NOT EXISTS clinic_id TEXT;
ALTER TABLE patients ADD COLUMN IF NOT EXISTS gestational_age_weeks DOUBLE PRECISION;

CREATE INDEX IF NOT EXISTS patients_dietitian_email_idx ON patients (dietitian_email);
CREATE INDEX IF NOT EXISTS patients_status_idx ON patients (status);
CREATE INDEX IF NOT EXISTS patients_clinic_id_idx ON patients (clinic_id);
CREATE INDEX IF NOT EXISTS user_profiles_clinic_id_idx ON user_profiles (clinic_id);

CREATE TABLE IF NOT EXISTS clinics (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  normalized_name TEXT NOT NULL,
  district TEXT,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS clinics_normalized_name_uidx ON clinics (normalized_name);

CREATE TABLE IF NOT EXISTS clinic_memberships (
  id TEXT PRIMARY KEY,
  clinic_id TEXT NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'clinician',
  status TEXT NOT NULL DEFAULT 'active',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS clinic_memberships_clinic_user_uidx
  ON clinic_memberships (clinic_id, user_id);
CREATE INDEX IF NOT EXISTS clinic_memberships_user_id_idx ON clinic_memberships (user_id);
CREATE INDEX IF NOT EXISTS clinic_memberships_clinic_id_idx ON clinic_memberships (clinic_id);

CREATE TABLE IF NOT EXISTS care_plans (
  id TEXT PRIMARY KEY,
  patient_id TEXT NOT NULL,
  patient_user_email TEXT,
  title TEXT NOT NULL,
  dietitian_name TEXT,
  condition TEXT,
  energy_target_kcal DOUBLE PRECISION,
  protein_target_g DOUBLE PRECISION,
  fluid_target_ml DOUBLE PRECISION,
  meal_plan TEXT,
  instructions TEXT,
  next_review_date TEXT,
  shared BOOLEAN NOT NULL DEFAULT FALSE,
  shared_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS care_plans_patient_id_idx ON care_plans (patient_id);

CREATE TABLE IF NOT EXISTS appointments (
  id TEXT PRIMARY KEY,
  patient_id TEXT,
  patient_user_email TEXT,
  patient_name TEXT,
  clinician_name TEXT,
  scheduled_for TEXT NOT NULL,
  title TEXT NOT NULL,
  mode TEXT DEFAULT 'in_clinic',
  status TEXT NOT NULL DEFAULT 'scheduled',
  notes TEXT,
  reminder_sent_at TIMESTAMPTZ,
  confirmation_sent_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE appointments ADD COLUMN IF NOT EXISTS reminder_sent_at TIMESTAMPTZ;
ALTER TABLE appointments ADD COLUMN IF NOT EXISTS confirmation_sent_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS appointments_patient_id_idx ON appointments (patient_id);
CREATE INDEX IF NOT EXISTS appointments_scheduled_for_idx ON appointments (scheduled_for);

CREATE UNIQUE INDEX IF NOT EXISTS user_profiles_user_id_idx
  ON user_profiles (user_id);

CREATE TABLE IF NOT EXISTS app_settings (
  id TEXT PRIMARY KEY,
  key TEXT NOT NULL UNIQUE DEFAULT 'global',
  trial_days INTEGER NOT NULL DEFAULT 30,
  currency TEXT NOT NULL DEFAULT 'MWK',
  airtel_number TEXT,
  tnm_number TEXT,
  bank_name TEXT,
  bank_account TEXT,
  support_whatsapp TEXT,
  support_email TEXT,
  payment_instructions TEXT,
  privacy_notice TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE app_settings ADD COLUMN IF NOT EXISTS support_whatsapp TEXT;
ALTER TABLE app_settings ADD COLUMN IF NOT EXISTS support_email TEXT;
ALTER TABLE app_settings ADD COLUMN IF NOT EXISTS bank_name TEXT;
ALTER TABLE app_settings ADD COLUMN IF NOT EXISTS payment_instructions TEXT;
ALTER TABLE app_settings ADD COLUMN IF NOT EXISTS privacy_notice TEXT;

CREATE TABLE IF NOT EXISTS data_requests (
  id TEXT PRIMARY KEY,
  user_email TEXT NOT NULL,
  type TEXT NOT NULL,
  message TEXT,
  status TEXT NOT NULL DEFAULT 'open',
  handled_by TEXT,
  handled_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS data_requests_created_at_idx ON data_requests (created_at);
CREATE INDEX IF NOT EXISTS data_requests_status_idx ON data_requests (status);

CREATE TABLE IF NOT EXISTS educational_content (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  audience TEXT NOT NULL DEFAULT 'patient',
  category TEXT,
  condition TEXT,
  summary TEXT,
  body TEXT NOT NULL,
  "references" TEXT,
  status TEXT NOT NULL DEFAULT 'draft',
  reviewed_by TEXT,
  review_date TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS educational_content_created_at_idx ON educational_content (created_at);
CREATE INDEX IF NOT EXISTS educational_content_status_idx ON educational_content (status);

CREATE TABLE IF NOT EXISTS plans (
  id TEXT PRIMARY KEY,
  key TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  audience TEXT,
  description TEXT,
  monthly_price DOUBLE PRECISION,
  annual_price DOUBLE PRECISION,
  monthly_months INTEGER DEFAULT 1,
  annual_months INTEGER DEFAULT 12,
  currency TEXT DEFAULT 'MWK',
  features JSONB NOT NULL DEFAULT '[]'::jsonb,
  premium_features JSONB NOT NULL DEFAULT '[]'::jsonb,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE plans ADD COLUMN IF NOT EXISTS audience TEXT;
ALTER TABLE plans ADD COLUMN IF NOT EXISTS description TEXT;
ALTER TABLE plans ADD COLUMN IF NOT EXISTS features JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE plans ADD COLUMN IF NOT EXISTS premium_features JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE plans ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

CREATE TABLE IF NOT EXISTS subscriptions (
  id TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  user_email TEXT NOT NULL,
  plan_key TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'none',
  billing_cycle TEXT,
  trial_start TIMESTAMPTZ,
  trial_ends_at TIMESTAMPTZ,
  current_period_end TIMESTAMPTZ,
  activated_by TEXT,
  activated_at TIMESTAMPTZ,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS subscriptions_user_id_idx ON subscriptions (user_id);

CREATE TABLE IF NOT EXISTS payment_submissions (
  id TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  user_email TEXT NOT NULL,
  payer_name TEXT,
  plan_key TEXT NOT NULL,
  billing_cycle TEXT NOT NULL,
  amount DOUBLE PRECISION NOT NULL,
  currency TEXT NOT NULL DEFAULT 'MWK',
  method TEXT NOT NULL,
  account_number TEXT,
  transaction_reference TEXT NOT NULL UNIQUE,
  paid_on TEXT,
  user_note TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  reviewed_by TEXT,
  reviewed_at TIMESTAMPTZ,
  review_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS payment_submissions_user_id_idx
  ON payment_submissions (user_id);

CREATE TABLE IF NOT EXISTS assessments (
  id TEXT PRIMARY KEY,
  patient_id TEXT NOT NULL,
  assessment_date TEXT NOT NULL,
  weight_kg DOUBLE PRECISION,
  height_cm DOUBLE PRECISION,
  length_cm DOUBLE PRECISION,
  bmi DOUBLE PRECISION,
  muac_cm DOUBLE PRECISION,
  head_circumference_cm DOUBLE PRECISION,
  waist_cm DOUBLE PRECISION,
  hip_cm DOUBLE PRECISION,
  triceps_skinfold_mm DOUBLE PRECISION,
  subscapular_skinfold_mm DOUBLE PRECISION,
  usual_weight_kg DOUBLE PRECISION,
  previous_weight_kg DOUBLE PRECISION,
  percent_weight_change DOUBLE PRECISION,
  weight_history TEXT,
  clinical_findings TEXT,
  medications TEXT,
  labs JSONB NOT NULL DEFAULT '[]'::jsonb,
  appetite TEXT DEFAULT 'good',
  allergies TEXT,
  preferences TEXT,
  food_availability TEXT,
  dietary_recall TEXT,
  food_frequency TEXT,
  supplements TEXT,
  athlete_session JSONB NOT NULL DEFAULT '{}'::jsonb,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE assessments ADD COLUMN IF NOT EXISTS athlete_session JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE assessments ADD COLUMN IF NOT EXISTS reason_for_visit TEXT;
ALTER TABLE assessments ADD COLUMN IF NOT EXISTS medical_history TEXT;
ALTER TABLE assessments ADD COLUMN IF NOT EXISTS medical_diagnosis TEXT;
ALTER TABLE assessments ADD COLUMN IF NOT EXISTS symptoms TEXT;
ALTER TABLE assessments ADD COLUMN IF NOT EXISTS usual_intake TEXT;
ALTER TABLE assessments ADD COLUMN IF NOT EXISTS dietary_restrictions TEXT;
ALTER TABLE assessments ADD COLUMN IF NOT EXISTS feeding_difficulties TEXT;
ALTER TABLE assessments ADD COLUMN IF NOT EXISTS nfpe_findings TEXT;
ALTER TABLE assessments ADD COLUMN IF NOT EXISTS social_context TEXT;
ALTER TABLE assessments ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'completed';

ALTER TABLE interventions ADD COLUMN IF NOT EXISTS responsible TEXT;
ALTER TABLE interventions ADD COLUMN IF NOT EXISTS feeding_plan TEXT;
ALTER TABLE interventions ADD COLUMN IF NOT EXISTS referral TEXT;

ALTER TABLE evaluations ADD COLUMN IF NOT EXISTS intervention_changes TEXT;

ALTER TABLE monitoring_records ADD COLUMN IF NOT EXISTS intervention_id TEXT;

CREATE INDEX IF NOT EXISTS assessments_patient_id_idx ON assessments (patient_id);
CREATE INDEX IF NOT EXISTS assessments_assessment_date_idx ON assessments (assessment_date);

CREATE TABLE IF NOT EXISTS nutrition_diagnoses (
  id TEXT PRIMARY KEY,
  patient_id TEXT NOT NULL,
  assessment_id TEXT,
  domain TEXT DEFAULT 'intake',
  problem TEXT,
  etiology TEXT,
  signs TEXT,
  statement TEXT,
  status TEXT NOT NULL DEFAULT 'active',
  diagnosed_on TEXT,
  resolved_on TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS nutrition_diagnoses_patient_id_idx
  ON nutrition_diagnoses (patient_id);

CREATE TABLE IF NOT EXISTS interventions (
  id TEXT PRIMARY KEY,
  patient_id TEXT NOT NULL,
  diagnosis_id TEXT,
  intervention_date TEXT NOT NULL,
  goals TEXT,
  energy_kcal DOUBLE PRECISION,
  protein_g DOUBLE PRECISION,
  carb_g DOUBLE PRECISION,
  fat_g DOUBLE PRECISION,
  fluid_ml DOUBLE PRECISION,
  calculation_notes TEXT,
  counselling_notes TEXT,
  meal_plan TEXT,
  exchanges TEXT,
  education_topics TEXT,
  follow_up_plan TEXT,
  review_date TEXT,
  status TEXT NOT NULL DEFAULT 'active',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS interventions_patient_id_idx ON interventions (patient_id);

CREATE TABLE IF NOT EXISTS monitoring_records (
  id TEXT PRIMARY KEY,
  patient_id TEXT NOT NULL,
  observation_date TEXT NOT NULL,
  weight_kg DOUBLE PRECISION,
  height_cm DOUBLE PRECISION,
  bmi DOUBLE PRECISION,
  muac_cm DOUBLE PRECISION,
  energy_intake_kcal DOUBLE PRECISION,
  protein_intake_g DOUBLE PRECISION,
  energy_adequacy_percent DOUBLE PRECISION,
  protein_adequacy_percent DOUBLE PRECISION,
  clinical_note TEXT,
  adverse_events TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS monitoring_records_patient_id_idx
  ON monitoring_records (patient_id);
CREATE INDEX IF NOT EXISTS monitoring_records_observation_date_idx
  ON monitoring_records (observation_date);

CREATE TABLE IF NOT EXISTS evaluations (
  id TEXT PRIMARY KEY,
  patient_id TEXT NOT NULL,
  intervention_id TEXT,
  evaluation_date TEXT NOT NULL,
  outcome TEXT,
  summary TEXT,
  barriers TEXT,
  next_steps TEXT,
  next_review_date TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS evaluations_patient_id_idx ON evaluations (patient_id);

CREATE TABLE IF NOT EXISTS recipes (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  purpose TEXT DEFAULT 'general',
  servings DOUBLE PRECISION DEFAULT 1,
  cooking_yield_percent DOUBLE PRECISION,
  final_weight_g DOUBLE PRECISION,
  retention_note TEXT,
  notes TEXT,
  ingredients JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE recipes ADD COLUMN IF NOT EXISTS description TEXT;
ALTER TABLE recipes ADD COLUMN IF NOT EXISTS cooking_method TEXT;
ALTER TABLE recipes ADD COLUMN IF NOT EXISTS retains_cooking_liquid BOOLEAN;
ALTER TABLE recipes ADD COLUMN IF NOT EXISTS yield_factor_id TEXT;
ALTER TABLE recipes ADD COLUMN IF NOT EXISTS calculation_version TEXT;

CREATE INDEX IF NOT EXISTS recipes_name_idx ON recipes (name);

CREATE TABLE IF NOT EXISTS yield_factors (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  factor DOUBLE PRECISION NOT NULL CHECK (factor >= 0),
  food_id TEXT REFERENCES foods(id) ON DELETE SET NULL,
  food_group TEXT,
  cooking_method TEXT NOT NULL,
  source TEXT NOT NULL,
  source_version TEXT NOT NULL,
  source_reference TEXT,
  status TEXT NOT NULL DEFAULT 'draft',
  reviewed_by TEXT,
  reviewed_at TIMESTAMPTZ,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS retention_factors (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  nutrient_code TEXT NOT NULL,
  factor DOUBLE PRECISION NOT NULL CHECK (factor >= 0 AND factor <= 1),
  food_id TEXT REFERENCES foods(id) ON DELETE SET NULL,
  food_group TEXT,
  cooking_method TEXT NOT NULL,
  retains_cooking_liquid BOOLEAN,
  source TEXT NOT NULL,
  source_version TEXT NOT NULL,
  source_reference TEXT,
  status TEXT NOT NULL DEFAULT 'draft',
  reviewed_by TEXT,
  reviewed_at TIMESTAMPTZ,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS yield_factors_status_idx ON yield_factors (status);
CREATE INDEX IF NOT EXISTS retention_factors_status_idx ON retention_factors (status);

CREATE TABLE IF NOT EXISTS meal_plans (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  patient_id TEXT,
  patient_name TEXT,
  purpose TEXT DEFAULT 'general',
  target_energy_kcal DOUBLE PRECISION,
  target_protein_g DOUBLE PRECISION,
  status TEXT NOT NULL DEFAULT 'draft',
  notes TEXT,
  meals JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS meal_plans_patient_id_idx ON meal_plans (patient_id);
CREATE INDEX IF NOT EXISTS meal_plans_created_at_idx ON meal_plans (created_at);

CREATE TABLE IF NOT EXISTS food_logs (
  id TEXT PRIMARY KEY,
  user_email TEXT NOT NULL,
  log_date TEXT NOT NULL,
  meal TEXT DEFAULT 'snack',
  food_name TEXT NOT NULL,
  amount_g DOUBLE PRECISION,
  energy_kcal DOUBLE PRECISION,
  protein_g DOUBLE PRECISION,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS food_logs_user_email_idx ON food_logs (user_email);
CREATE INDEX IF NOT EXISTS food_logs_log_date_idx ON food_logs (log_date);

CREATE TABLE IF NOT EXISTS hydration_logs (
  id TEXT PRIMARY KEY,
  user_email TEXT NOT NULL,
  log_date TEXT NOT NULL,
  volume_ml DOUBLE PRECISION NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS hydration_logs_user_email_idx ON hydration_logs (user_email);

CREATE TABLE IF NOT EXISTS weight_logs (
  id TEXT PRIMARY KEY,
  user_email TEXT NOT NULL,
  log_date TEXT NOT NULL,
  weight_kg DOUBLE PRECISION NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS weight_logs_user_email_idx ON weight_logs (user_email);
CREATE INDEX IF NOT EXISTS weight_logs_log_date_idx ON weight_logs (log_date);

CREATE TABLE IF NOT EXISTS student_cases (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  difficulty TEXT DEFAULT 'intermediate',
  condition TEXT,
  age_years INTEGER,
  sex TEXT,
  district TEXT,
  history TEXT,
  anthropometry TEXT,
  labs TEXT,
  dietary TEXT,
  tasks JSONB NOT NULL DEFAULT '[]'::jsonb,
  model_pes TEXT,
  discussion TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS student_cases_created_at_idx ON student_cases (created_at);

CREATE TABLE IF NOT EXISTS practice_submissions (
  id TEXT PRIMARY KEY,
  user_email TEXT NOT NULL,
  case_id TEXT,
  case_title TEXT,
  section TEXT NOT NULL DEFAULT 'pes',
  content TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'submitted',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS practice_submissions_user_email_idx ON practice_submissions (user_email);

-- MFA (TOTP + SMS)
CREATE TABLE IF NOT EXISTS mfa_factors (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  method TEXT NOT NULL,
  secret TEXT,
  phone_e164 TEXT,
  phone_hint TEXT,
  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS mfa_factors_user_method_unique
  ON mfa_factors (user_id, method);
CREATE INDEX IF NOT EXISTS mfa_factors_user_id_idx ON mfa_factors (user_id);

CREATE TABLE IF NOT EXISTS mfa_challenges (
  id SERIAL PRIMARY KEY,
  token_hash TEXT NOT NULL UNIQUE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  purpose TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  pending_totp_secret TEXT,
  pending_phone TEXT,
  management_granted BOOLEAN NOT NULL DEFAULT FALSE,
  consumed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS mfa_challenges_token_hash_unique
  ON mfa_challenges (token_hash);
CREATE INDEX IF NOT EXISTS mfa_challenges_user_id_idx ON mfa_challenges (user_id);

CREATE TABLE IF NOT EXISTS mfa_otp_codes (
  id SERIAL PRIMARY KEY,
  challenge_id INTEGER NOT NULL REFERENCES mfa_challenges(id) ON DELETE CASCADE,
  code_hash TEXT NOT NULL,
  purpose TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  consumed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS mfa_otp_codes_challenge_id_idx ON mfa_otp_codes (challenge_id);

CREATE TABLE IF NOT EXISTS mfa_trusted_devices (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS mfa_trusted_devices_token_hash_unique
  ON mfa_trusted_devices (token_hash);
CREATE INDEX IF NOT EXISTS mfa_trusted_devices_user_id_idx ON mfa_trusted_devices (user_id);
ALTER TABLE users ADD COLUMN IF NOT EXISTS email_verified BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE recipes ADD COLUMN IF NOT EXISTS created_by_email TEXT;
ALTER TABLE meal_plans ADD COLUMN IF NOT EXISTS created_by_email TEXT;

CREATE TABLE IF NOT EXISTS email_verification_codes (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  code_hash TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  consumed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS email_verification_codes_user_id_idx
  ON email_verification_codes (user_id);

CREATE TABLE IF NOT EXISTS condition_pathways (
  id TEXT PRIMARY KEY,
  module_key TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  day_count INTEGER NOT NULL DEFAULT 1,
  day_templates JSONB NOT NULL DEFAULT '[]'::jsonb,
  food_group_rules JSONB NOT NULL DEFAULT '{}'::jsonb,
  nutrient_caps JSONB NOT NULL DEFAULT '{}'::jsonb,
  flags JSONB NOT NULL DEFAULT '{}'::jsonb,
  notes TEXT,
  created_by_email TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS condition_pathways_module_key_idx ON condition_pathways (module_key);
CREATE INDEX IF NOT EXISTS condition_pathways_active_idx ON condition_pathways (active);

ALTER TABLE meal_plans ADD COLUMN IF NOT EXISTS pathway_id TEXT;
ALTER TABLE meal_plans ADD COLUMN IF NOT EXISTS day_count INTEGER NOT NULL DEFAULT 1;
ALTER TABLE meal_plans ADD COLUMN IF NOT EXISTS reviewed_by TEXT;
ALTER TABLE meal_plans ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMPTZ;
ALTER TABLE meal_plans ADD COLUMN IF NOT EXISTS review_note TEXT;

CREATE TABLE IF NOT EXISTS shopping_lists (
  id TEXT PRIMARY KEY,
  meal_plan_id TEXT NOT NULL,
  title TEXT NOT NULL,
  created_by_email TEXT,
  notes TEXT,
  items JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS shopping_lists_meal_plan_id_idx ON shopping_lists (meal_plan_id);


CREATE TABLE IF NOT EXISTS sync_ops (
  id TEXT PRIMARY KEY,
  client_op_id TEXT NOT NULL UNIQUE,
  user_email TEXT,
  method TEXT NOT NULL,
  path TEXT NOT NULL,
  response_status INTEGER NOT NULL,
  response_body JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS programmes (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  organization_name TEXT,
  clinic_id TEXT,
  district TEXT,
  start_date TEXT,
  end_date TEXT,
  status TEXT NOT NULL DEFAULT 'active',
  challenges TEXT,
  recommendations TEXT,
  created_by_email TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS programmes_clinic_id_idx ON programmes (clinic_id);
CREATE INDEX IF NOT EXISTS programmes_district_idx ON programmes (district);
CREATE INDEX IF NOT EXISTS programmes_status_idx ON programmes (status);

CREATE TABLE IF NOT EXISTS programme_targets (
  id TEXT PRIMARY KEY,
  programme_id TEXT NOT NULL,
  metric_key TEXT NOT NULL,
  label TEXT NOT NULL,
  target_value DOUBLE PRECISION NOT NULL,
  unit TEXT DEFAULT 'count',
  period_start TEXT,
  period_end TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS programme_targets_programme_id_idx
  ON programme_targets (programme_id);
CREATE INDEX IF NOT EXISTS programme_targets_metric_key_idx
  ON programme_targets (metric_key);

CREATE TABLE IF NOT EXISTS scheduled_programme_reports (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  programme_id TEXT,
  clinic_id TEXT,
  district TEXT,
  report_type TEXT NOT NULL DEFAULT 'donor_pack',
  frequency TEXT NOT NULL DEFAULT 'monthly',
  period_mode TEXT NOT NULL DEFAULT 'previous_month',
  format TEXT NOT NULL DEFAULT 'excel',
  recipients JSONB NOT NULL DEFAULT '[]'::jsonb,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  next_run_at TIMESTAMPTZ,
  last_run_at TIMESTAMPTZ,
  last_status TEXT,
  last_error TEXT,
  last_snapshot JSONB,
  created_by_email TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS scheduled_programme_reports_active_idx
  ON scheduled_programme_reports (active);
CREATE INDEX IF NOT EXISTS scheduled_programme_reports_next_run_at_idx
  ON scheduled_programme_reports (next_run_at);

CREATE TABLE IF NOT EXISTS formula_calculations (
  id TEXT PRIMARY KEY,
  user_email TEXT NOT NULL,
  patient_id TEXT,
  formula_id TEXT NOT NULL,
  equation_name TEXT NOT NULL,
  reference_text TEXT,
  reference_year TEXT,
  source_label TEXT,
  age_band TEXT,
  sex TEXT,
  weight_kg DOUBLE PRECISION,
  height_cm DOUBLE PRECISION,
  factor TEXT,
  units TEXT,
  calculated_value DOUBLE PRECISION NOT NULL,
  final_value DOUBLE PRECISION NOT NULL,
  overridden BOOLEAN NOT NULL DEFAULT FALSE,
  override_reason TEXT,
  inputs JSONB NOT NULL DEFAULT '{}'::jsonb,
  detail JSONB,
  calculated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS formula_calculations_user_email_idx
  ON formula_calculations (user_email);
CREATE INDEX IF NOT EXISTS formula_calculations_formula_id_idx
  ON formula_calculations (formula_id);
CREATE INDEX IF NOT EXISTS formula_calculations_calculated_at_idx
  ON formula_calculations (calculated_at DESC);
