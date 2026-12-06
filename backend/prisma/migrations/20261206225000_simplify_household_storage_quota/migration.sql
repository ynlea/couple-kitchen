-- Simplify household storage quota: remove plans/tiers/expiry, raise default to 800 MB,
-- and preserve existing custom quotas (> 800 MB) as permanent per-household quota_bytes.

-- 1. Add new nullable quota_bytes columns
ALTER TABLE "household_storage_quotas" ADD COLUMN "quota_bytes" BIGINT;
ALTER TABLE "household_storage_quota_logs" ADD COLUMN "from_quota_bytes" BIGINT;
ALTER TABLE "household_storage_quota_logs" ADD COLUMN "to_quota_bytes" BIGINT;

-- 2. Backfill household_storage_quotas preserving existing custom / paid capacities
--    Default is now 800 MB (838860800 bytes); previous free baseline was 200 MB (209715200 bytes).
UPDATE "household_storage_quotas"
SET "quota_bytes" = CASE
  WHEN "tier" = 'basic_2gb' THEN 2147483648 + GREATEST(0, COALESCE("bonus_bytes", 0))
  WHEN "tier" = 'plus_5gb'  THEN 5368709120 + GREATEST(0, COALESCE("bonus_bytes", 0))
  WHEN "tier" = 'pro_10gb'  THEN 10737418240 + GREATEST(0, COALESCE("bonus_bytes", 0))
  WHEN COALESCE("bonus_bytes", 0) > 0 AND (209715200 + "bonus_bytes") > 838860800
    THEN 209715200 + "bonus_bytes"
  ELSE NULL
END;

-- 3. Backfill audit log snapshots so historical quota changes stay readable
UPDATE "household_storage_quota_logs"
SET
  "from_quota_bytes" = CASE
    WHEN "from_tier" = 'basic_2gb' THEN 2147483648 + GREATEST(0, COALESCE("from_bonus_bytes", 0))
    WHEN "from_tier" = 'plus_5gb'  THEN 5368709120 + GREATEST(0, COALESCE("from_bonus_bytes", 0))
    WHEN "from_tier" = 'pro_10gb'  THEN 10737418240 + GREATEST(0, COALESCE("from_bonus_bytes", 0))
    WHEN COALESCE("from_bonus_bytes", 0) > 0 THEN 209715200 + "from_bonus_bytes"
    ELSE NULL
  END,
  "to_quota_bytes" = CASE
    WHEN "to_tier" = 'basic_2gb' THEN 2147483648 + GREATEST(0, COALESCE("to_bonus_bytes", 0))
    WHEN "to_tier" = 'plus_5gb'  THEN 5368709120 + GREATEST(0, COALESCE("to_bonus_bytes", 0))
    WHEN "to_tier" = 'pro_10gb'  THEN 10737418240 + GREATEST(0, COALESCE("to_bonus_bytes", 0))
    WHEN COALESCE("to_bonus_bytes", 0) > 0 THEN 209715200 + "to_bonus_bytes"
    ELSE NULL
  END;

-- 4. Drop obsolete plan/tier/expiry columns, index, and enums
DROP INDEX IF EXISTS "household_storage_quotas_tier_expires_at_idx";

ALTER TABLE "household_storage_quotas"
  DROP COLUMN "tier",
  DROP COLUMN "expires_at",
  DROP COLUMN "bonus_bytes";

ALTER TABLE "household_storage_quota_logs"
  DROP COLUMN "reason",
  DROP COLUMN "from_tier",
  DROP COLUMN "to_tier",
  DROP COLUMN "from_expires_at",
  DROP COLUMN "to_expires_at",
  DROP COLUMN "from_bonus_bytes",
  DROP COLUMN "to_bonus_bytes";

DROP TYPE IF EXISTS "StorageTier";
DROP TYPE IF EXISTS "StorageQuotaChangeReason";
