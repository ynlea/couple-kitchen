CREATE TABLE "notification_preferences" (
  "id" TEXT NOT NULL,
  "user_id" TEXT NOT NULL,
  "enabled" BOOLEAN NOT NULL DEFAULT true,
  "anniversary_offsets" INTEGER[] NOT NULL DEFAULT ARRAY[30,7,1,0]::INTEGER[],
  "period_start_offsets" INTEGER[] NOT NULL DEFAULT ARRAY[5,1,0]::INTEGER[],
  "medicine_remaining_days" INTEGER[] NOT NULL DEFAULT ARRAY[7,5,1]::INTEGER[],
  "quiet_hours_enabled" BOOLEAN NOT NULL DEFAULT true,
  "quiet_hours_start" TEXT NOT NULL DEFAULT '22:00',
  "quiet_hours_end" TEXT NOT NULL DEFAULT '08:00',
  "wechat_sync_snapshot" JSONB NOT NULL DEFAULT '{}',
  "wechat_synced_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "notification_preferences_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "notification_preferences_user_id_key" ON "notification_preferences"("user_id");

ALTER TABLE "notification_preferences"
  ADD CONSTRAINT "notification_preferences_user_id_fkey"
  FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

INSERT INTO "notification_preferences" (
  "id",
  "user_id",
  "enabled",
  "anniversary_offsets",
  "period_start_offsets",
  "medicine_remaining_days",
  "quiet_hours_enabled",
  "quiet_hours_start",
  "quiet_hours_end",
  "created_at",
  "updated_at"
)
SELECT
  'np_' || md5("id" || ':notification_preferences'),
  "id",
  true,
  ARRAY[30,7,1,0]::INTEGER[],
  ARRAY[5,1,0]::INTEGER[],
  ARRAY[7,5,1]::INTEGER[],
  true,
  '22:00',
  '08:00',
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
FROM "users"
ON CONFLICT ("user_id") DO NOTHING;
