ALTER TABLE recipes ADD COLUMN IF NOT EXISTS cooking_method TEXT;
ALTER TABLE recipes ADD COLUMN IF NOT EXISTS retains_cooking_liquid BOOLEAN;
ALTER TABLE recipes ADD COLUMN IF NOT EXISTS yield_factor_id TEXT;
ALTER TABLE recipes ADD COLUMN IF NOT EXISTS calculation_version TEXT;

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
