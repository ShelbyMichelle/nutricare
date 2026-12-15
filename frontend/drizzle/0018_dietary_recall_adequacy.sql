-- Section 3: 24-hour recall adequacy, fluid targets, original vs corrected entries.
ALTER TABLE "dietary_assessments" ADD COLUMN IF NOT EXISTS "original_entries" jsonb NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE "dietary_assessments" ADD COLUMN IF NOT EXISTS "energy_target_kcal" double precision;
ALTER TABLE "dietary_assessments" ADD COLUMN IF NOT EXISTS "protein_target_g" double precision;
ALTER TABLE "dietary_assessments" ADD COLUMN IF NOT EXISTS "fluid_target_ml" double precision;
ALTER TABLE "dietary_assessments" ADD COLUMN IF NOT EXISTS "fluid_target_method" text DEFAULT 'none';
ALTER TABLE "dietary_assessments" ADD COLUMN IF NOT EXISTS "corrected" boolean NOT NULL DEFAULT false;
