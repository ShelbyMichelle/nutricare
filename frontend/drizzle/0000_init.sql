CREATE TABLE "app_settings" (
	"id" text PRIMARY KEY NOT NULL,
	"key" text DEFAULT 'global' NOT NULL,
	"trial_days" integer DEFAULT 30 NOT NULL,
	"currency" text DEFAULT 'MWK' NOT NULL,
	"airtel_number" text,
	"tnm_number" text,
	"bank_name" text,
	"bank_account" text,
	"support_whatsapp" text,
	"support_email" text,
	"payment_instructions" text,
	"privacy_notice" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "app_settings_key_unique" UNIQUE("key")
);
--> statement-breakpoint
CREATE TABLE "appointments" (
	"id" text PRIMARY KEY NOT NULL,
	"patient_id" text,
	"patient_user_email" text,
	"patient_name" text,
	"clinician_name" text,
	"scheduled_for" text NOT NULL,
	"title" text NOT NULL,
	"mode" text DEFAULT 'in_clinic',
	"status" text DEFAULT 'scheduled' NOT NULL,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "assessments" (
	"id" text PRIMARY KEY NOT NULL,
	"patient_id" text NOT NULL,
	"assessment_date" text NOT NULL,
	"weight_kg" double precision,
	"height_cm" double precision,
	"length_cm" double precision,
	"bmi" double precision,
	"muac_cm" double precision,
	"head_circumference_cm" double precision,
	"waist_cm" double precision,
	"hip_cm" double precision,
	"triceps_skinfold_mm" double precision,
	"subscapular_skinfold_mm" double precision,
	"usual_weight_kg" double precision,
	"previous_weight_kg" double precision,
	"percent_weight_change" double precision,
	"weight_history" text,
	"clinical_findings" text,
	"medications" text,
	"labs" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"appetite" text DEFAULT 'good',
	"allergies" text,
	"preferences" text,
	"food_availability" text,
	"dietary_recall" text,
	"food_frequency" text,
	"supplements" text,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "audit_logs" (
	"id" text PRIMARY KEY NOT NULL,
	"actor_email" text,
	"actor_role" text,
	"action" text NOT NULL,
	"target_type" text,
	"target_label" text,
	"details" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "care_plans" (
	"id" text PRIMARY KEY NOT NULL,
	"patient_id" text NOT NULL,
	"patient_user_email" text,
	"title" text NOT NULL,
	"dietitian_name" text,
	"condition" text,
	"energy_target_kcal" double precision,
	"protein_target_g" double precision,
	"fluid_target_ml" double precision,
	"meal_plan" text,
	"instructions" text,
	"next_review_date" text,
	"shared" boolean DEFAULT false NOT NULL,
	"shared_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "data_requests" (
	"id" text PRIMARY KEY NOT NULL,
	"user_email" text NOT NULL,
	"type" text NOT NULL,
	"message" text,
	"status" text DEFAULT 'open' NOT NULL,
	"handled_by" text,
	"handled_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "dietary_assessments" (
	"id" text PRIMARY KEY NOT NULL,
	"patient_id" text NOT NULL,
	"method" text DEFAULT 'recall_24h' NOT NULL,
	"recall_date" text NOT NULL,
	"entries" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"frequency_notes" text,
	"reference_standard_id" text,
	"reference_name" text,
	"reference_source" text,
	"assumptions" text,
	"notes" text,
	"recorded_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "educational_content" (
	"id" text PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"audience" text DEFAULT 'patient' NOT NULL,
	"category" text,
	"condition" text,
	"summary" text,
	"body" text NOT NULL,
	"references" text,
	"status" text DEFAULT 'draft' NOT NULL,
	"reviewed_by" text,
	"review_date" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "evaluations" (
	"id" text PRIMARY KEY NOT NULL,
	"patient_id" text NOT NULL,
	"intervention_id" text,
	"evaluation_date" text NOT NULL,
	"outcome" text,
	"summary" text,
	"barriers" text,
	"next_steps" text,
	"next_review_date" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "food_logs" (
	"id" text PRIMARY KEY NOT NULL,
	"user_email" text NOT NULL,
	"log_date" text NOT NULL,
	"meal" text DEFAULT 'snack',
	"food_name" text NOT NULL,
	"amount_g" double precision,
	"energy_kcal" double precision,
	"protein_g" double precision,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "food_portions" (
	"id" text PRIMARY KEY NOT NULL,
	"food_id" text NOT NULL,
	"food_name" text,
	"label" text NOT NULL,
	"measure" text,
	"unit_type" text,
	"grams" double precision NOT NULL,
	"source" text,
	"verified" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "food_revisions" (
	"id" text PRIMARY KEY NOT NULL,
	"food_id" text NOT NULL,
	"food_name" text,
	"food_code" text,
	"changed_by_email" text,
	"change_note" text,
	"previous" jsonb DEFAULT '[]'::jsonb,
	"dataset_edition" text,
	"dataset_version" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "foods" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"english_name" text,
	"food_code" text,
	"local_names" text,
	"regional_names" text,
	"food_group" text DEFAULT 'other',
	"preparation_state" text DEFAULT 'not_stated',
	"description" text,
	"edible_portion_percent" double precision,
	"density_g_per_ml" double precision,
	"household_measure" text,
	"serving_size_g" double precision,
	"provenance" text DEFAULT 'local_extension',
	"data_quality" text DEFAULT 'user_entered',
	"dataset_edition" text,
	"dataset_version" text,
	"source" text,
	"source_url" text,
	"reference" text,
	"year" integer,
	"seasonality" text,
	"notes" text,
	"image_url" text,
	"image_credit" text,
	"verified" boolean DEFAULT false NOT NULL,
	"verified_by" text,
	"verified_at" timestamp with time zone,
	"revision" integer DEFAULT 1 NOT NULL,
	"nutrients" jsonb DEFAULT '{}'::jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "hydration_logs" (
	"id" text PRIMARY KEY NOT NULL,
	"user_email" text NOT NULL,
	"log_date" text NOT NULL,
	"volume_ml" double precision NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "interventions" (
	"id" text PRIMARY KEY NOT NULL,
	"patient_id" text NOT NULL,
	"diagnosis_id" text,
	"intervention_date" text NOT NULL,
	"goals" text,
	"energy_kcal" double precision,
	"protein_g" double precision,
	"carb_g" double precision,
	"fat_g" double precision,
	"fluid_ml" double precision,
	"calculation_notes" text,
	"counselling_notes" text,
	"meal_plan" text,
	"exchanges" text,
	"education_topics" text,
	"follow_up_plan" text,
	"review_date" text,
	"status" text DEFAULT 'active' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "meal_plans" (
	"id" text PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"patient_id" text,
	"patient_name" text,
	"purpose" text DEFAULT 'general',
	"target_energy_kcal" double precision,
	"target_protein_g" double precision,
	"status" text DEFAULT 'draft' NOT NULL,
	"notes" text,
	"meals" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "mfa_challenges" (
	"id" serial PRIMARY KEY NOT NULL,
	"token_hash" text NOT NULL,
	"user_id" integer NOT NULL,
	"purpose" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"pending_totp_secret" text,
	"pending_phone" text,
	"management_granted" boolean DEFAULT false NOT NULL,
	"consumed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "mfa_challenges_token_hash_unique" UNIQUE("token_hash")
);
--> statement-breakpoint
CREATE TABLE "mfa_factors" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"method" text NOT NULL,
	"secret" text,
	"phone_e164" text,
	"phone_hint" text,
	"enabled" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "mfa_otp_codes" (
	"id" serial PRIMARY KEY NOT NULL,
	"challenge_id" integer NOT NULL,
	"code_hash" text NOT NULL,
	"purpose" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"consumed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "mfa_trusted_devices" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"token_hash" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "mfa_trusted_devices_token_hash_unique" UNIQUE("token_hash")
);
--> statement-breakpoint
CREATE TABLE "monitoring_records" (
	"id" text PRIMARY KEY NOT NULL,
	"patient_id" text NOT NULL,
	"observation_date" text NOT NULL,
	"weight_kg" double precision,
	"height_cm" double precision,
	"bmi" double precision,
	"muac_cm" double precision,
	"energy_intake_kcal" double precision,
	"protein_intake_g" double precision,
	"energy_adequacy_percent" double precision,
	"protein_adequacy_percent" double precision,
	"clinical_note" text,
	"adverse_events" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "nutrition_diagnoses" (
	"id" text PRIMARY KEY NOT NULL,
	"patient_id" text NOT NULL,
	"assessment_id" text,
	"domain" text DEFAULT 'intake',
	"problem" text,
	"etiology" text,
	"signs" text,
	"statement" text,
	"status" text DEFAULT 'active' NOT NULL,
	"diagnosed_on" text,
	"resolved_on" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "password_reset_tokens" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"token_hash" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"used_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "password_reset_tokens_token_hash_unique" UNIQUE("token_hash")
);
--> statement-breakpoint
CREATE TABLE "patients" (
	"id" text PRIMARY KEY NOT NULL,
	"mrn" text NOT NULL,
	"full_name" text NOT NULL,
	"sex" text DEFAULT 'female',
	"dob" text,
	"age_years" integer,
	"phone" text,
	"guardian" text,
	"district" text,
	"clinic_name" text,
	"patient_user_email" text,
	"baseline_weight_kg" double precision,
	"baseline_height_cm" double precision,
	"conditions" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"notes" text,
	"status" text DEFAULT 'active' NOT NULL,
	"consent_shared" boolean DEFAULT false NOT NULL,
	"consent_date" text,
	"dietitian_name" text,
	"dietitian_email" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "payment_submissions" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"user_email" text NOT NULL,
	"payer_name" text,
	"plan_key" text NOT NULL,
	"billing_cycle" text NOT NULL,
	"amount" double precision NOT NULL,
	"currency" text DEFAULT 'MWK' NOT NULL,
	"method" text NOT NULL,
	"account_number" text,
	"transaction_reference" text NOT NULL,
	"paid_on" text,
	"user_note" text,
	"status" text DEFAULT 'pending' NOT NULL,
	"reviewed_by" text,
	"reviewed_at" timestamp with time zone,
	"review_note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "payment_submissions_transaction_reference_unique" UNIQUE("transaction_reference")
);
--> statement-breakpoint
CREATE TABLE "plans" (
	"id" text PRIMARY KEY NOT NULL,
	"key" text NOT NULL,
	"name" text NOT NULL,
	"audience" text,
	"description" text,
	"monthly_price" double precision,
	"annual_price" double precision,
	"monthly_months" integer DEFAULT 1,
	"annual_months" integer DEFAULT 12,
	"currency" text DEFAULT 'MWK',
	"features" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"premium_features" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "plans_key_unique" UNIQUE("key")
);
--> statement-breakpoint
CREATE TABLE "practice_submissions" (
	"id" text PRIMARY KEY NOT NULL,
	"user_email" text NOT NULL,
	"case_id" text,
	"case_title" text,
	"section" text DEFAULT 'pes' NOT NULL,
	"content" text NOT NULL,
	"status" text DEFAULT 'submitted' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "quiz_attempts" (
	"id" text PRIMARY KEY NOT NULL,
	"user_email" text NOT NULL,
	"score" integer DEFAULT 0 NOT NULL,
	"total" integer DEFAULT 0 NOT NULL,
	"category" text DEFAULT 'mixed',
	"answers" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "quiz_questions" (
	"id" text PRIMARY KEY NOT NULL,
	"question" text NOT NULL,
	"options" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"correct_index" integer DEFAULT 0 NOT NULL,
	"explanation" text,
	"category" text DEFAULT 'mixed',
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "recipes" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"purpose" text DEFAULT 'general',
	"servings" double precision DEFAULT 1,
	"cooking_yield_percent" double precision,
	"final_weight_g" double precision,
	"retention_note" text,
	"notes" text,
	"ingredients" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "reference_standards" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"applies_to" text,
	"source" text NOT NULL,
	"source_url" text,
	"notes" text,
	"values" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "student_cases" (
	"id" text PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"difficulty" text DEFAULT 'intermediate',
	"condition" text,
	"age_years" integer,
	"sex" text,
	"district" text,
	"history" text,
	"anthropometry" text,
	"labs" text,
	"dietary" text,
	"tasks" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"model_pes" text,
	"discussion" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "subscriptions" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"user_email" text NOT NULL,
	"plan_key" text NOT NULL,
	"status" text DEFAULT 'none' NOT NULL,
	"billing_cycle" text,
	"trial_start" timestamp with time zone,
	"trial_ends_at" timestamp with time zone,
	"current_period_end" timestamp with time zone,
	"activated_by" text,
	"activated_at" timestamp with time zone,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "user_profiles" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"user_email" text NOT NULL,
	"role_selected" text DEFAULT 'professional' NOT NULL,
	"full_name" text,
	"phone" text,
	"clinic_name" text,
	"district" text,
	"professional_title" text,
	"license_number" text,
	"supervisor_name" text,
	"consent_privacy" boolean DEFAULT false NOT NULL,
	"consent_date" text,
	"consent_version" text,
	"onboarded" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" serial PRIMARY KEY NOT NULL,
	"email" text NOT NULL,
	"hashed_password" text,
	"full_name" text,
	"google_id" text,
	"avatar_url" text,
	"role" text DEFAULT 'user' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_email_unique" UNIQUE("email"),
	CONSTRAINT "users_google_id_unique" UNIQUE("google_id")
);
--> statement-breakpoint
CREATE TABLE "weight_logs" (
	"id" text PRIMARY KEY NOT NULL,
	"user_email" text NOT NULL,
	"log_date" text NOT NULL,
	"weight_kg" double precision NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "food_portions" ADD CONSTRAINT "food_portions_food_id_foods_id_fk" FOREIGN KEY ("food_id") REFERENCES "public"."foods"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "food_revisions" ADD CONSTRAINT "food_revisions_food_id_foods_id_fk" FOREIGN KEY ("food_id") REFERENCES "public"."foods"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mfa_challenges" ADD CONSTRAINT "mfa_challenges_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mfa_factors" ADD CONSTRAINT "mfa_factors_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mfa_otp_codes" ADD CONSTRAINT "mfa_otp_codes_challenge_id_mfa_challenges_id_fk" FOREIGN KEY ("challenge_id") REFERENCES "public"."mfa_challenges"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mfa_trusted_devices" ADD CONSTRAINT "mfa_trusted_devices_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "password_reset_tokens" ADD CONSTRAINT "password_reset_tokens_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payment_submissions" ADD CONSTRAINT "payment_submissions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_profiles" ADD CONSTRAINT "user_profiles_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
