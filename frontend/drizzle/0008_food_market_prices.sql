ALTER TABLE "foods"
  ADD COLUMN IF NOT EXISTS "market_price_mwk_per_kg" double precision;

ALTER TABLE "foods"
  ADD COLUMN IF NOT EXISTS "market_price_source" text;

ALTER TABLE "foods"
  ADD COLUMN IF NOT EXISTS "market_price_date" text;
