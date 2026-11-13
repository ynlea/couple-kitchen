-- Auto-fill predicted periods as real records (user-toggleable in settings).
ALTER TABLE "health_cycle_settings"
  ADD COLUMN IF NOT EXISTS "auto_fill_enabled" BOOLEAN NOT NULL DEFAULT true;

-- Earlier builds wrote forecast mirrors as `predicted` placeholder rows. They are being
-- replaced by real records, so drop the leftovers to avoid double-counting in the calendar.
DELETE FROM "health_cycle_periods" WHERE "source" = 'predicted';
