-- Section 2: ADIME workflow fields for Nutrium-style dietitian visits.
ALTER TABLE "assessments" ADD COLUMN IF NOT EXISTS "reason_for_visit" text;
ALTER TABLE "assessments" ADD COLUMN IF NOT EXISTS "medical_history" text;
ALTER TABLE "assessments" ADD COLUMN IF NOT EXISTS "medical_diagnosis" text;
ALTER TABLE "assessments" ADD COLUMN IF NOT EXISTS "symptoms" text;
ALTER TABLE "assessments" ADD COLUMN IF NOT EXISTS "usual_intake" text;
ALTER TABLE "assessments" ADD COLUMN IF NOT EXISTS "dietary_restrictions" text;
ALTER TABLE "assessments" ADD COLUMN IF NOT EXISTS "feeding_difficulties" text;
ALTER TABLE "assessments" ADD COLUMN IF NOT EXISTS "nfpe_findings" text;
ALTER TABLE "assessments" ADD COLUMN IF NOT EXISTS "social_context" text;
ALTER TABLE "assessments" ADD COLUMN IF NOT EXISTS "status" text NOT NULL DEFAULT 'completed';

ALTER TABLE "interventions" ADD COLUMN IF NOT EXISTS "responsible" text;
ALTER TABLE "interventions" ADD COLUMN IF NOT EXISTS "feeding_plan" text;
ALTER TABLE "interventions" ADD COLUMN IF NOT EXISTS "referral" text;

ALTER TABLE "evaluations" ADD COLUMN IF NOT EXISTS "intervention_changes" text;

ALTER TABLE "monitoring_records" ADD COLUMN IF NOT EXISTS "intervention_id" text;
