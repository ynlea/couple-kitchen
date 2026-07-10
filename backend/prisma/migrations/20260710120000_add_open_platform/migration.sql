-- Add Open Platform API key storage and lightweight call audit logs.

CREATE TABLE "open_api_keys" (
    "id" TEXT NOT NULL,
    "household_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "key_prefix" TEXT NOT NULL,
    "secret_hash" TEXT NOT NULL,
    "scopes" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "last_used_at" TIMESTAMP(3),
    "revoked_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "open_api_keys_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "open_api_call_logs" (
    "id" TEXT NOT NULL,
    "key_id" TEXT NOT NULL,
    "household_id" TEXT NOT NULL,
    "method" TEXT NOT NULL,
    "path" TEXT NOT NULL,
    "status_code" INTEGER NOT NULL,
    "duration_ms" INTEGER NOT NULL,
    "request_id" TEXT,
    "called_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "open_api_call_logs_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "open_api_keys_key_prefix_key" ON "open_api_keys"("key_prefix");
CREATE UNIQUE INDEX "open_api_keys_secret_hash_key" ON "open_api_keys"("secret_hash");
CREATE INDEX "open_api_keys_household_id_idx" ON "open_api_keys"("household_id");
CREATE INDEX "open_api_call_logs_key_id_called_at_idx" ON "open_api_call_logs"("key_id", "called_at");
CREATE INDEX "open_api_call_logs_household_id_called_at_idx" ON "open_api_call_logs"("household_id", "called_at");

ALTER TABLE "open_api_keys"
ADD CONSTRAINT "open_api_keys_household_id_fkey"
FOREIGN KEY ("household_id") REFERENCES "households"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "open_api_call_logs"
ADD CONSTRAINT "open_api_call_logs_key_id_fkey"
FOREIGN KEY ("key_id") REFERENCES "open_api_keys"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "open_api_call_logs"
ADD CONSTRAINT "open_api_call_logs_household_id_fkey"
FOREIGN KEY ("household_id") REFERENCES "households"("id")
ON DELETE CASCADE ON UPDATE CASCADE;
