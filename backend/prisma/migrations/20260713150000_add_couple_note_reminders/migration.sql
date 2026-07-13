CREATE TYPE "CoupleNoteRemindAudience" AS ENUM ('self', 'both');

ALTER TABLE "couple_notes"
  ADD COLUMN "remind_date" DATE,
  ADD COLUMN "remind_time" TEXT,
  ADD COLUMN "remind_audience" "CoupleNoteRemindAudience",
  ADD COLUMN "reminder_notified_at" TIMESTAMP(3);

CREATE INDEX "couple_notes_household_id_remind_date_idx" ON "couple_notes"("household_id", "remind_date");
