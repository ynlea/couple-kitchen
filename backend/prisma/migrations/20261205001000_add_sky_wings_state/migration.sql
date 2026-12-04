-- CreateTable
CREATE TABLE "sky_wings_states" (
    "id" TEXT NOT NULL,
    "household_id" TEXT NOT NULL,
    "accounts" JSONB NOT NULL DEFAULT '[]',
    "history" JSONB NOT NULL DEFAULT '[]',
    "version" INTEGER NOT NULL DEFAULT 1,
    "last_updated_by_user_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "sky_wings_states_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "sky_wings_states_household_id_key" ON "sky_wings_states"("household_id");

-- AddForeignKey
ALTER TABLE "sky_wings_states" ADD CONSTRAINT "sky_wings_states_household_id_fkey" FOREIGN KEY ("household_id") REFERENCES "households"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sky_wings_states" ADD CONSTRAINT "sky_wings_states_last_updated_by_user_id_fkey" FOREIGN KEY ("last_updated_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
