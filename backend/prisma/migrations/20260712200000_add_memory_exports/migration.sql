-- CreateEnum
CREATE TYPE "MemoryExportStatus" AS ENUM ('queued', 'processing', 'succeeded', 'failed', 'expired');

-- CreateTable
CREATE TABLE "memory_exports" (
    "id" TEXT NOT NULL,
    "household_id" TEXT NOT NULL,
    "requester_user_id" TEXT NOT NULL,
    "range_start" TIMESTAMP(3) NOT NULL,
    "range_end" TIMESTAMP(3) NOT NULL,
    "kinds" "JournalEventKind"[] DEFAULT ARRAY[]::"JournalEventKind"[],
    "event_ids_snapshot" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "status" "MemoryExportStatus" NOT NULL DEFAULT 'queued',
    "object_key" TEXT,
    "file_size" INTEGER,
    "expires_at" TIMESTAMP(3),
    "error_code" TEXT,
    "warnings" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "started_at" TIMESTAMP(3),
    "completed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "memory_exports_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "memory_exports_household_id_created_at_idx" ON "memory_exports"("household_id", "created_at");
CREATE INDEX "memory_exports_status_expires_at_idx" ON "memory_exports"("status", "expires_at");

ALTER TABLE "memory_exports" ADD CONSTRAINT "memory_exports_household_id_fkey" FOREIGN KEY ("household_id") REFERENCES "households"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "memory_exports" ADD CONSTRAINT "memory_exports_requester_user_id_fkey" FOREIGN KEY ("requester_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
