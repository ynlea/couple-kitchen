-- Run after applying 20260709120000_health_cycle_calendar_vnext.
-- Count queries are rollout reports. The anomaly queries should return zero rows.

SELECT 'period_count' AS check_name, COUNT(*) AS value
FROM health_cycle_periods;

SELECT 'daily_log_count' AS check_name, COUNT(*) AS value
FROM health_cycle_daily_logs;

SELECT 'period_households_without_settings' AS check_name, COUNT(DISTINCT p.household_id) AS value
FROM health_cycle_periods p
LEFT JOIN health_cycle_settings s ON s.household_id = p.household_id
WHERE s.household_id IS NULL;

SELECT *
FROM health_cycle_periods
WHERE end_date IS NULL;

SELECT *
FROM health_cycle_periods
WHERE end_date < start_date;

SELECT current_period.*
FROM health_cycle_periods current_period
JOIN health_cycle_periods next_period
  ON next_period.household_id = current_period.household_id
 AND next_period.start_date > current_period.start_date
WHERE current_period.end_date >= next_period.start_date;

SELECT *
FROM health_cycle_daily_logs
WHERE flow_level::text IN ('none', 'spotting');

WITH ordered_periods AS (
  SELECT
    p.*,
    LEAD(p.start_date) OVER (
      PARTITION BY p.household_id
      ORDER BY p.start_date ASC, p.created_at ASC
    ) AS next_start_date
  FROM health_cycle_periods p
)
SELECT *
FROM ordered_periods
WHERE next_start_date IS NOT NULL
  AND cycle_days <> GREATEST(next_start_date - start_date, 1);

SELECT *
FROM health_cycle_periods
WHERE end_date IS NOT NULL
  AND period_days <> GREATEST(end_date - start_date + 1, 1);
