CREATE TYPE "AnniversaryRecurrence" AS ENUM ('once', 'yearly');
CREATE TYPE "SubscriptionGrantStatus" AS ENUM ('accepted', 'rejected');
CREATE TYPE "NotificationChannel" AS ENUM ('in_app', 'wechat');
CREATE TYPE "NotificationDeliveryStatus" AS ENUM ('pending', 'sent', 'failed', 'skipped');

CREATE TABLE "anniversaries" (
  "id" TEXT NOT NULL, "household_id" TEXT NOT NULL, "title" TEXT NOT NULL, "description" TEXT,
  "category" TEXT NOT NULL, "event_date" DATE NOT NULL, "recurrence" "AnniversaryRecurrence" NOT NULL DEFAULT 'yearly',
  "reminder_offsets" INTEGER[] DEFAULT ARRAY[30,7,1,0]::INTEGER[], "reminder_enabled" BOOLEAN NOT NULL DEFAULT true,
  "cover_object_key" TEXT, "version" INTEGER NOT NULL DEFAULT 1, "created_by_user_id" TEXT NOT NULL,
  "last_updated_by_user_id" TEXT NOT NULL, "archived_at" TIMESTAMP(3), "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL, CONSTRAINT "anniversaries_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "subscription_grants" (
  "id" TEXT NOT NULL, "user_id" TEXT NOT NULL, "template_id" TEXT NOT NULL, "status" "SubscriptionGrantStatus" NOT NULL,
  "available_count" INTEGER NOT NULL DEFAULT 0, "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL, CONSTRAINT "subscription_grants_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "notification_deliveries" (
  "id" TEXT NOT NULL, "household_id" TEXT NOT NULL, "anniversary_id" TEXT NOT NULL, "user_id" TEXT NOT NULL,
  "occurrence_date" DATE NOT NULL, "offset_days" INTEGER NOT NULL, "channel" "NotificationChannel" NOT NULL,
  "status" "NotificationDeliveryStatus" NOT NULL DEFAULT 'pending', "scheduled_at" TIMESTAMP(3) NOT NULL,
  "sent_at" TIMESTAMP(3), "error_code" TEXT, "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL, CONSTRAINT "notification_deliveries_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "anniversaries_household_id_event_date_idx" ON "anniversaries"("household_id", "event_date");
CREATE UNIQUE INDEX "subscription_grants_user_id_template_id_key" ON "subscription_grants"("user_id", "template_id");
CREATE UNIQUE INDEX "notification_deliveries_anniversary_id_user_id_occurrence_date_offset_days_channel_key" ON "notification_deliveries"("anniversary_id", "user_id", "occurrence_date", "offset_days", "channel");
CREATE INDEX "notification_deliveries_user_id_channel_status_scheduled_at_idx" ON "notification_deliveries"("user_id", "channel", "status", "scheduled_at");
ALTER TABLE "anniversaries" ADD CONSTRAINT "anniversaries_household_id_fkey" FOREIGN KEY ("household_id") REFERENCES "households"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "anniversaries" ADD CONSTRAINT "anniversaries_created_by_user_id_fkey" FOREIGN KEY ("created_by_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "anniversaries" ADD CONSTRAINT "anniversaries_last_updated_by_user_id_fkey" FOREIGN KEY ("last_updated_by_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "subscription_grants" ADD CONSTRAINT "subscription_grants_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "notification_deliveries" ADD CONSTRAINT "notification_deliveries_household_id_fkey" FOREIGN KEY ("household_id") REFERENCES "households"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "notification_deliveries" ADD CONSTRAINT "notification_deliveries_anniversary_id_fkey" FOREIGN KEY ("anniversary_id") REFERENCES "anniversaries"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "notification_deliveries" ADD CONSTRAINT "notification_deliveries_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
