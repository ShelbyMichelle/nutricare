ALTER TABLE "app_settings"
  ALTER COLUMN "trial_days" SET DEFAULT 30;

UPDATE "app_settings"
SET "trial_days" = 30
WHERE "key" = 'global';
