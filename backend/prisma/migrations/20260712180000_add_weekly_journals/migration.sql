CREATE TABLE "weekly_journals" (
  "id" TEXT NOT NULL,
  "household_id" TEXT NOT NULL,
  "week_start_date" DATE NOT NULL,
  "week_end_date" DATE NOT NULL,
  "timezone" TEXT NOT NULL,
  "snapshot_version" INTEGER NOT NULL DEFAULT 1,
  "snapshot" JSONB NOT NULL,
  "event_count" INTEGER NOT NULL DEFAULT 0,
  "order_count" INTEGER NOT NULL DEFAULT 0,
  "review_count" INTEGER NOT NULL DEFAULT 0,
  "photo_count" INTEGER NOT NULL DEFAULT 0,
  "wish_count" INTEGER NOT NULL DEFAULT 0,
  "frozen_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "weekly_journals_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "weekly_journal_reflections" (
  "id" TEXT NOT NULL,
  "weekly_journal_id" TEXT NOT NULL,
  "user_id" TEXT NOT NULL,
  "mood" TEXT,
  "note" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "weekly_journal_reflections_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "weekly_journals_household_id_week_start_date_key" ON "weekly_journals"("household_id", "week_start_date");
CREATE INDEX "weekly_journals_household_id_week_start_date_idx" ON "weekly_journals"("household_id", "week_start_date");
CREATE UNIQUE INDEX "weekly_journal_reflections_weekly_journal_id_user_id_key" ON "weekly_journal_reflections"("weekly_journal_id", "user_id");
ALTER TABLE "weekly_journals" ADD CONSTRAINT "weekly_journals_household_id_fkey" FOREIGN KEY ("household_id") REFERENCES "households"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "weekly_journal_reflections" ADD CONSTRAINT "weekly_journal_reflections_weekly_journal_id_fkey" FOREIGN KEY ("weekly_journal_id") REFERENCES "weekly_journals"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "weekly_journal_reflections" ADD CONSTRAINT "weekly_journal_reflections_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
