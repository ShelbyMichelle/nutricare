ALTER TABLE foods
  ADD COLUMN IF NOT EXISTS nutrient_qualifiers JSONB NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE foods
  ADD COLUMN IF NOT EXISTS nutrient_origins JSONB NOT NULL DEFAULT '{}'::jsonb;
