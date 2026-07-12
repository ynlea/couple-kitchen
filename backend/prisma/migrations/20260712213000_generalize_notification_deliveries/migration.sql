ALTER TABLE "notification_deliveries"
  ADD COLUMN "kind" TEXT,
  ADD COLUMN "source_type" TEXT,
  ADD COLUMN "source_id" TEXT,
  ADD COLUMN "dedupe_key" TEXT,
  ADD COLUMN "template_id" TEXT,
  ADD COLUMN "payload_snapshot" JSONB NOT NULL DEFAULT '{}';

UPDATE "notification_deliveries" AS delivery
SET
  "kind" = 'anniversary_reminder',
  "source_type" = 'anniversary',
  "source_id" = delivery."anniversary_id",
  "dedupe_key" = 'anniversary:' || delivery."anniversary_id" || ':' ||
    to_char(delivery."occurrence_date", 'YYYY-MM-DD') || ':' ||
    delivery."offset_days"::TEXT,
  "template_id" = CASE
    WHEN delivery."channel" = 'wechat' THEN 'UJ86yiBK9RTzX2h2zXCZOWz7gJQkq0cgUYYiQkSSiWM'
    ELSE NULL
  END,
  "payload_snapshot" = jsonb_build_object(
    'title', anniversary."title",
    'category', anniversary."category",
    'occurrenceDate', to_char(delivery."occurrence_date", 'YYYY-MM-DD'),
    'offsetDays', delivery."offset_days"
  )
FROM "anniversaries" AS anniversary
WHERE anniversary."id" = delivery."anniversary_id";

ALTER TABLE "notification_deliveries"
  ALTER COLUMN "kind" SET NOT NULL,
  ALTER COLUMN "source_type" SET NOT NULL,
  ALTER COLUMN "source_id" SET NOT NULL,
  ALTER COLUMN "dedupe_key" SET NOT NULL;

DROP INDEX IF EXISTS "notification_deliveries_anniversary_id_user_id_occurrence_date_offset_days_channel_key";
ALTER TABLE "notification_deliveries" DROP CONSTRAINT IF EXISTS "notification_deliveries_anniversary_id_fkey";

ALTER TABLE "notification_deliveries"
  DROP COLUMN "anniversary_id",
  DROP COLUMN "occurrence_date",
  DROP COLUMN "offset_days";

CREATE UNIQUE INDEX "notification_deliveries_household_id_user_id_channel_dedupe_key_key"
  ON "notification_deliveries"("household_id", "user_id", "channel", "dedupe_key");
CREATE INDEX "notification_deliveries_household_id_kind_scheduled_at_idx"
  ON "notification_deliveries"("household_id", "kind", "scheduled_at");
CREATE INDEX "notification_deliveries_source_type_source_id_idx"
  ON "notification_deliveries"("source_type", "source_id");
