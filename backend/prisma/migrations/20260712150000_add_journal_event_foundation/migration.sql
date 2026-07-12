-- AlterTable
ALTER TABLE "households" ADD COLUMN "timezone" TEXT NOT NULL DEFAULT 'Asia/Shanghai';

-- CreateEnum
CREATE TYPE "JournalEventKind" AS ENUM ('order_completed', 'review_saved', 'wish_completed', 'anniversary');
CREATE TYPE "JournalEventSourceType" AS ENUM ('order', 'review', 'wish', 'anniversary_occurrence');
CREATE TYPE "JournalReactionType" AS ENUM ('heart', 'star', 'flower');
CREATE TYPE "BackgroundJobStatus" AS ENUM ('queued', 'processing', 'succeeded', 'failed');

-- CreateTable
CREATE TABLE "journal_events" (
  "id" TEXT NOT NULL,
  "household_id" TEXT NOT NULL,
  "kind" "JournalEventKind" NOT NULL,
  "source_type" "JournalEventSourceType" NOT NULL,
  "source_id" TEXT NOT NULL,
  "occurred_at" TIMESTAMP(3) NOT NULL,
  "title_snapshot" TEXT NOT NULL,
  "summary_snapshot" TEXT,
  "payload_snapshot" JSONB NOT NULL DEFAULT '{}',
  "hidden_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "journal_events_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "journal_event_supplements" (
  "id" TEXT NOT NULL,
  "event_id" TEXT NOT NULL,
  "author_user_id" TEXT NOT NULL,
  "note" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "journal_event_supplements_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "journal_event_supplement_images" (
  "id" TEXT NOT NULL,
  "supplement_id" TEXT NOT NULL,
  "uploaded_object_id" TEXT NOT NULL,
  "sort_order" INTEGER NOT NULL DEFAULT 0,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "journal_event_supplement_images_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "journal_event_reactions" (
  "id" TEXT NOT NULL,
  "event_id" TEXT NOT NULL,
  "user_id" TEXT NOT NULL,
  "type" "JournalReactionType" NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "journal_event_reactions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "background_jobs" (
  "id" TEXT NOT NULL,
  "household_id" TEXT,
  "kind" TEXT NOT NULL,
  "dedupe_key" TEXT NOT NULL,
  "payload" JSONB NOT NULL DEFAULT '{}',
  "status" "BackgroundJobStatus" NOT NULL DEFAULT 'queued',
  "available_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "max_attempts" INTEGER NOT NULL DEFAULT 5,
  "lease_owner" TEXT,
  "lease_expires_at" TIMESTAMP(3),
  "last_error" TEXT,
  "completed_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "background_jobs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "journal_events_household_id_source_type_source_id_key" ON "journal_events"("household_id", "source_type", "source_id");
CREATE INDEX "journal_events_household_id_occurred_at_id_idx" ON "journal_events"("household_id", "occurred_at", "id");
CREATE INDEX "journal_events_household_id_kind_occurred_at_id_idx" ON "journal_events"("household_id", "kind", "occurred_at", "id");
CREATE UNIQUE INDEX "journal_event_supplements_event_id_author_user_id_key" ON "journal_event_supplements"("event_id", "author_user_id");
CREATE UNIQUE INDEX "journal_event_supplement_images_supplement_id_sort_order_key" ON "journal_event_supplement_images"("supplement_id", "sort_order");
CREATE UNIQUE INDEX "journal_event_supplement_images_supplement_id_uploaded_object_id_key" ON "journal_event_supplement_images"("supplement_id", "uploaded_object_id");
CREATE UNIQUE INDEX "journal_event_reactions_event_id_user_id_type_key" ON "journal_event_reactions"("event_id", "user_id", "type");
CREATE INDEX "journal_event_reactions_event_id_type_idx" ON "journal_event_reactions"("event_id", "type");
CREATE UNIQUE INDEX "background_jobs_kind_dedupe_key_key" ON "background_jobs"("kind", "dedupe_key");
CREATE INDEX "background_jobs_status_available_at_idx" ON "background_jobs"("status", "available_at");
CREATE INDEX "background_jobs_lease_expires_at_idx" ON "background_jobs"("lease_expires_at");

-- AddForeignKey
ALTER TABLE "journal_events" ADD CONSTRAINT "journal_events_household_id_fkey" FOREIGN KEY ("household_id") REFERENCES "households"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "journal_event_supplements" ADD CONSTRAINT "journal_event_supplements_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "journal_events"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "journal_event_supplements" ADD CONSTRAINT "journal_event_supplements_author_user_id_fkey" FOREIGN KEY ("author_user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "journal_event_supplement_images" ADD CONSTRAINT "journal_event_supplement_images_supplement_id_fkey" FOREIGN KEY ("supplement_id") REFERENCES "journal_event_supplements"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "journal_event_supplement_images" ADD CONSTRAINT "journal_event_supplement_images_uploaded_object_id_fkey" FOREIGN KEY ("uploaded_object_id") REFERENCES "uploaded_objects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "journal_event_reactions" ADD CONSTRAINT "journal_event_reactions_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "journal_events"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "journal_event_reactions" ADD CONSTRAINT "journal_event_reactions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "background_jobs" ADD CONSTRAINT "background_jobs_household_id_fkey" FOREIGN KEY ("household_id") REFERENCES "households"("id") ON DELETE CASCADE ON UPDATE CASCADE;
