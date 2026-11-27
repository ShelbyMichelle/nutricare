ALTER TABLE recipes
  ADD COLUMN IF NOT EXISTS created_by_email TEXT;

ALTER TABLE meal_plans
  ADD COLUMN IF NOT EXISTS created_by_email TEXT;
