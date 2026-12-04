ALTER TABLE interventions
  ADD COLUMN IF NOT EXISTS goals_structured JSONB NOT NULL DEFAULT '[]'::jsonb;

ALTER TABLE evaluations
  ADD COLUMN IF NOT EXISTS goal_outcomes JSONB NOT NULL DEFAULT '[]'::jsonb;
