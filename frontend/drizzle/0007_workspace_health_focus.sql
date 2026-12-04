ALTER TABLE "user_profiles"
  ADD COLUMN IF NOT EXISTS "health_focus" jsonb NOT NULL DEFAULT '[]'::jsonb;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_name = 'user_profiles'
      AND column_name = 'health_focus'
      AND data_type = 'text'
  ) THEN
    ALTER TABLE "user_profiles"
      ALTER COLUMN "health_focus" TYPE jsonb
      USING CASE
        WHEN NULLIF(BTRIM("health_focus"), '') IS NULL THEN '[]'::jsonb
        ELSE jsonb_build_array("health_focus")
      END;
    ALTER TABLE "user_profiles"
      ALTER COLUMN "health_focus" SET DEFAULT '[]'::jsonb;
    ALTER TABLE "user_profiles"
      ALTER COLUMN "health_focus" SET NOT NULL;
  END IF;
END $$;

ALTER TABLE "user_profiles"
  ADD COLUMN IF NOT EXISTS "health_focus_other" text;
