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
