-- Bind API keys to a household member, retain audit history after deletion,
-- and add the independent work-task notification preference.
ALTER TABLE "notification_preferences"
ADD COLUMN "work_task_enabled" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "open_api_keys"
ADD COLUMN "owner_user_id" TEXT,
ADD COLUMN "secret_ciphertext" TEXT;

-- Existing hash-only keys are retained for authentication until administrators
-- delete and recreate them. Assign their household owner where one exists.
UPDATE "open_api_keys" AS key
SET "owner_user_id" = member."user_id"
FROM "household_members" AS member
WHERE member."household_id" = key."household_id"
  AND member."role" = 'owner'
  AND key."owner_user_id" IS NULL;

ALTER TABLE "open_api_keys"
ALTER COLUMN "owner_user_id" SET NOT NULL;

ALTER TABLE "open_api_keys"
ADD CONSTRAINT "open_api_keys_owner_user_id_fkey"
FOREIGN KEY ("owner_user_id") REFERENCES "users"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE INDEX "open_api_keys_household_id_owner_user_id_idx"
ON "open_api_keys"("household_id", "owner_user_id");

ALTER TABLE "open_api_call_logs"
ADD COLUMN "key_prefix" TEXT,
ADD COLUMN "owner_user_id" TEXT;

UPDATE "open_api_call_logs" AS log
SET "key_prefix" = key."key_prefix",
    "owner_user_id" = key."owner_user_id"
FROM "open_api_keys" AS key
WHERE key."id" = log."key_id";

ALTER TABLE "open_api_call_logs"
ALTER COLUMN "key_prefix" SET NOT NULL,
ALTER COLUMN "owner_user_id" SET NOT NULL,
ALTER COLUMN "key_id" DROP NOT NULL;

ALTER TABLE "open_api_call_logs"
DROP CONSTRAINT "open_api_call_logs_key_id_fkey",
ADD CONSTRAINT "open_api_call_logs_key_id_fkey"
FOREIGN KEY ("key_id") REFERENCES "open_api_keys"("id")
ON DELETE SET NULL ON UPDATE CASCADE;
