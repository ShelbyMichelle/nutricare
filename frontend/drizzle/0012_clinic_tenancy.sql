CREATE EXTENSION IF NOT EXISTS pgcrypto;--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "clinics" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"normalized_name" text NOT NULL,
	"district" text,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "clinics_normalized_name_uidx" ON "clinics" ("normalized_name");--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "clinic_memberships" (
	"id" text PRIMARY KEY NOT NULL,
	"clinic_id" text NOT NULL,
	"user_id" integer NOT NULL,
	"role" text DEFAULT 'clinician' NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "clinic_memberships_clinic_user_uidx" ON "clinic_memberships" ("clinic_id","user_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "clinic_memberships_user_id_idx" ON "clinic_memberships" ("user_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "clinic_memberships_clinic_id_idx" ON "clinic_memberships" ("clinic_id");--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "clinic_memberships" ADD CONSTRAINT "clinic_memberships_clinic_id_clinics_id_fk" FOREIGN KEY ("clinic_id") REFERENCES "public"."clinics"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "clinic_memberships" ADD CONSTRAINT "clinic_memberships_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;--> statement-breakpoint
ALTER TABLE "user_profiles" ADD COLUMN IF NOT EXISTS "clinic_id" text;--> statement-breakpoint
ALTER TABLE "patients" ADD COLUMN IF NOT EXISTS "clinic_id" text;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "patients_clinic_id_idx" ON "patients" ("clinic_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "user_profiles_clinic_id_idx" ON "user_profiles" ("clinic_id");--> statement-breakpoint
-- Backfill clinics from distinct normalized clinic_name values
INSERT INTO clinics (id, name, normalized_name, active)
SELECT
  gen_random_uuid()::text,
  display_name,
  normalized,
  true
FROM (
  SELECT
    lower(trim(both from regexp_replace(clinic_name, '\s+', ' ', 'g'))) AS normalized,
    min(trim(both from regexp_replace(clinic_name, '\s+', ' ', 'g'))) AS display_name
  FROM (
    SELECT clinic_name FROM user_profiles WHERE coalesce(trim(clinic_name), '') <> ''
    UNION ALL
    SELECT clinic_name FROM patients WHERE coalesce(trim(clinic_name), '') <> ''
  ) names
  GROUP BY 1
) distinct_names
ON CONFLICT (normalized_name) DO NOTHING;--> statement-breakpoint
UPDATE user_profiles up
SET clinic_id = c.id
FROM clinics c
WHERE up.clinic_id IS NULL
  AND coalesce(trim(up.clinic_name), '') <> ''
  AND c.normalized_name = lower(trim(both from regexp_replace(up.clinic_name, '\s+', ' ', 'g')));--> statement-breakpoint
UPDATE patients p
SET clinic_id = c.id
FROM clinics c
WHERE p.clinic_id IS NULL
  AND coalesce(trim(p.clinic_name), '') <> ''
  AND c.normalized_name = lower(trim(both from regexp_replace(p.clinic_name, '\s+', ' ', 'g')));--> statement-breakpoint
-- Memberships from profiles with a clinic
INSERT INTO clinic_memberships (id, clinic_id, user_id, role, status)
SELECT
  gen_random_uuid()::text,
  up.clinic_id,
  up.user_id,
  CASE
    WHEN up.role_selected = 'clinic_admin' THEN 'clinic_admin'
    WHEN up.role_selected = 'student' THEN 'viewer'
    ELSE 'clinician'
  END,
  'active'
FROM user_profiles up
WHERE up.clinic_id IS NOT NULL
  AND up.role_selected IN ('clinic_admin', 'professional', 'student')
ON CONFLICT (clinic_id, user_id) DO NOTHING;
