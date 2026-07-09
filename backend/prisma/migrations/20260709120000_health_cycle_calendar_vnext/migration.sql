-- Health-cycle calendar vNext keeps existing records but changes daily-state keys
-- to stable enums and backfills missing period end dates for calendar display.

CREATE TYPE "HealthCycleFlowColor" AS ENUM ('light_red', 'bright_red', 'dark_red', 'brown', 'black');
CREATE TYPE "HealthCyclePainLevel" AS ENUM ('none', 'mild', 'moderate', 'severe', 'extreme');

ALTER TYPE "HealthCycleFlowLevel" RENAME TO "HealthCycleFlowLevel_old";
CREATE TYPE "HealthCycleFlowLevel" AS ENUM ('very_light', 'light', 'medium', 'heavy', 'very_heavy');

ALTER TABLE "health_cycle_daily_logs"
  ALTER COLUMN "flow_level" TYPE "HealthCycleFlowLevel"
  USING (
    CASE "flow_level"::text
      WHEN 'none' THEN NULL
      WHEN 'spotting' THEN 'very_light'
      WHEN 'light' THEN 'light'
      WHEN 'medium' THEN 'medium'
      WHEN 'heavy' THEN 'heavy'
      ELSE NULL
    END
  )::"HealthCycleFlowLevel";

DROP TYPE "HealthCycleFlowLevel_old";

ALTER TABLE "health_cycle_daily_logs"
  ADD COLUMN "flow_color" "HealthCycleFlowColor";

ALTER TABLE "health_cycle_daily_logs"
  ALTER COLUMN "pain_level" TYPE "HealthCyclePainLevel"
  USING (
    CASE
      WHEN "pain_level" IS NULL THEN NULL
      WHEN "pain_level" = 0 THEN 'none'
      WHEN "pain_level" BETWEEN 1 AND 3 THEN 'mild'
      WHEN "pain_level" BETWEEN 4 AND 6 THEN 'moderate'
      WHEN "pain_level" BETWEEN 7 AND 8 THEN 'severe'
      WHEN "pain_level" BETWEEN 9 AND 10 THEN 'extreme'
      ELSE NULL
    END
  )::"HealthCyclePainLevel";

WITH ordered_periods AS (
  SELECT
    p.id,
    p.start_date,
    LEAD(p.start_date) OVER (
      PARTITION BY p.household_id
      ORDER BY p.start_date ASC, p.created_at ASC
    ) AS next_start_date,
    COALESCE(s.average_period_days, 5) AS inferred_period_days
  FROM "health_cycle_periods" p
  LEFT JOIN "health_cycle_settings" s ON s.household_id = p.household_id
),
backfilled_end_dates AS (
  SELECT
    id,
    CASE
      WHEN next_start_date IS NULL THEN start_date + (GREATEST(inferred_period_days, 1) - 1)
      ELSE LEAST(
        start_date + (GREATEST(inferred_period_days, 1) - 1),
        next_start_date - 1
      )
    END AS end_date
  FROM ordered_periods
)
UPDATE "health_cycle_periods" p
SET "end_date" = b.end_date
FROM backfilled_end_dates b
WHERE p.id = b.id
  AND p.end_date IS NULL;

WITH ordered_periods AS (
  SELECT
    p.id,
    p.start_date,
    p.end_date,
    COALESCE(s.average_cycle_days, 28) AS fallback_cycle_days,
    COALESCE(s.average_period_days, 5) AS fallback_period_days,
    LEAD(p.start_date) OVER (
      PARTITION BY p.household_id
      ORDER BY p.start_date ASC, p.created_at ASC
    ) AS next_start_date
  FROM "health_cycle_periods" p
  LEFT JOIN "health_cycle_settings" s ON s.household_id = p.household_id
)
UPDATE "health_cycle_periods" p
SET
  "cycle_days" = CASE
    WHEN o.next_start_date IS NULL THEN GREATEST(o.fallback_cycle_days, 1)
    ELSE GREATEST(o.next_start_date - o.start_date, 1)
  END,
  "period_days" = CASE
    WHEN o.end_date IS NULL THEN GREATEST(o.fallback_period_days, 1)
    ELSE GREATEST(o.end_date - o.start_date + 1, 1)
  END
FROM ordered_periods o
WHERE p.id = o.id;
