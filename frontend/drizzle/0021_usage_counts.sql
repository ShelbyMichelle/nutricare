-- Anonymous usage counts for the public impact page (month + tool + total only).
CREATE TABLE IF NOT EXISTS "usage_counts" (
  "month" text NOT NULL,
  "tool" text NOT NULL,
  "count" integer DEFAULT 0 NOT NULL,
  CONSTRAINT "usage_counts_month_tool_pk" PRIMARY KEY ("month", "tool")
);
