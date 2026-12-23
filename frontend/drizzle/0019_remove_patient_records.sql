-- OfficialCare edition: no patient records are kept (owner's privacy rules, 21 Dec 2026).
-- Removes every table that held patient profiles, assessments, plans, logs or appointments,
-- the offline sync log, saved formula runs, and programme reporting.
DROP TABLE IF EXISTS "evaluations" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "monitoring_records" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "interventions" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "nutrition_diagnoses" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "assessments" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "dietary_assessments" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "appointments" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "care_plans" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "patients" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "food_logs" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "hydration_logs" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "weight_logs" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "formula_calculations" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "sync_ops" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "scheduled_programme_reports" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "programme_targets" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "programmes" CASCADE;--> statement-breakpoint
ALTER TABLE "meal_plans" DROP COLUMN IF EXISTS "patient_id";--> statement-breakpoint
ALTER TABLE "meal_plans" DROP COLUMN IF EXISTS "patient_name";
--> statement-breakpoint
ALTER TABLE "user_profiles" DROP COLUMN IF EXISTS "health_focus";--> statement-breakpoint
ALTER TABLE "user_profiles" DROP COLUMN IF EXISTS "health_focus_other";
