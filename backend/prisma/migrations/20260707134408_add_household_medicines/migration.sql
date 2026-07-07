-- CreateTable
CREATE TABLE "medicines" (
    "id" TEXT NOT NULL,
    "household_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "unit_label" TEXT NOT NULL,
    "baseline_remaining_quantity" DECIMAL(10,2) NOT NULL,
    "baseline_date" TIMESTAMP(3) NOT NULL,
    "daily_consumption_quantity" DECIMAL(10,2) NOT NULL,
    "units_per_box" DECIMAL(10,2) NOT NULL,
    "last_updated_by_user_id" TEXT,
    "archived_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "medicines_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "medicines" ADD CONSTRAINT "medicines_household_id_fkey" FOREIGN KEY ("household_id") REFERENCES "households"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "medicines" ADD CONSTRAINT "medicines_last_updated_by_user_id_fkey" FOREIGN KEY ("last_updated_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
