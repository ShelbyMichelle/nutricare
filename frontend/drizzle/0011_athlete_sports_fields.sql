ALTER TABLE "patients" ADD COLUMN IF NOT EXISTS "athlete_profile" jsonb DEFAULT '{}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "assessments" ADD COLUMN IF NOT EXISTS "athlete_session" jsonb DEFAULT '{}'::jsonb NOT NULL;
