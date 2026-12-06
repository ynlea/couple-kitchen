-- CreateEnum
CREATE TYPE "StorageTier" AS ENUM ('free', 'basic_2gb', 'plus_5gb', 'pro_10gb');

-- CreateEnum
CREATE TYPE "StorageQuotaChangeReason" AS ENUM ('admin_adjust', 'purchase', 'upgrade', 'refund_rollback');

-- AlterTable
ALTER TABLE "uploaded_objects" ADD COLUMN "storage_bytes" INTEGER NOT NULL DEFAULT 0;

-- Backfill baseline storage_bytes from original size for existing rows
UPDATE "uploaded_objects" SET "storage_bytes" = "size" WHERE "storage_bytes" = 0;

-- CreateIndex
CREATE INDEX "uploaded_objects_household_id_created_at_idx" ON "uploaded_objects"("household_id", "created_at");

-- CreateTable
CREATE TABLE "household_storage_quotas" (
    "id" TEXT NOT NULL,
    "household_id" TEXT NOT NULL,
    "tier" "StorageTier" NOT NULL DEFAULT 'free',
    "expires_at" TIMESTAMP(3),
    "bonus_bytes" BIGINT NOT NULL DEFAULT 0,
    "updated_by_user_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "household_storage_quotas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "household_storage_quota_logs" (
    "id" TEXT NOT NULL,
    "household_id" TEXT NOT NULL,
    "actor_user_id" TEXT,
    "reason" "StorageQuotaChangeReason" NOT NULL,
    "from_tier" "StorageTier" NOT NULL,
    "to_tier" "StorageTier" NOT NULL,
    "from_expires_at" TIMESTAMP(3),
    "to_expires_at" TIMESTAMP(3),
    "from_bonus_bytes" BIGINT NOT NULL DEFAULT 0,
    "to_bonus_bytes" BIGINT NOT NULL DEFAULT 0,
    "note" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "household_storage_quota_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "household_storage_quotas_household_id_key" ON "household_storage_quotas"("household_id");

-- CreateIndex
CREATE INDEX "household_storage_quotas_tier_expires_at_idx" ON "household_storage_quotas"("tier", "expires_at");

-- CreateIndex
CREATE INDEX "household_storage_quota_logs_household_id_created_at_idx" ON "household_storage_quota_logs"("household_id", "created_at");

-- AddForeignKey
ALTER TABLE "household_storage_quotas" ADD CONSTRAINT "household_storage_quotas_household_id_fkey" FOREIGN KEY ("household_id") REFERENCES "households"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "household_storage_quotas" ADD CONSTRAINT "household_storage_quotas_updated_by_user_id_fkey" FOREIGN KEY ("updated_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "household_storage_quota_logs" ADD CONSTRAINT "household_storage_quota_logs_household_id_fkey" FOREIGN KEY ("household_id") REFERENCES "households"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "household_storage_quota_logs" ADD CONSTRAINT "household_storage_quota_logs_actor_user_id_fkey" FOREIGN KEY ("actor_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
