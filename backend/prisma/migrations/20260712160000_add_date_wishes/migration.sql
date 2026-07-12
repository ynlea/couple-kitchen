CREATE TYPE "DateWishStatus" AS ENUM ('idea', 'planned', 'completed', 'archived');

CREATE TABLE "date_wishes" (
  "id" TEXT NOT NULL,
  "household_id" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "description" TEXT,
  "category" TEXT NOT NULL,
  "budget_level" TEXT,
  "time_frame" TEXT,
  "status" "DateWishStatus" NOT NULL DEFAULT 'idea',
  "sort_order" INTEGER NOT NULL DEFAULT 0,
  "version" INTEGER NOT NULL DEFAULT 1,
  "created_by_user_id" TEXT NOT NULL,
  "last_updated_by_user_id" TEXT NOT NULL,
  "completed_at" TIMESTAMP(3),
  "archived_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "date_wishes_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "date_wishes_household_id_status_sort_order_id_idx" ON "date_wishes"("household_id", "status", "sort_order", "id");
CREATE INDEX "date_wishes_household_id_updated_at_idx" ON "date_wishes"("household_id", "updated_at");
ALTER TABLE "date_wishes" ADD CONSTRAINT "date_wishes_household_id_fkey" FOREIGN KEY ("household_id") REFERENCES "households"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "date_wishes" ADD CONSTRAINT "date_wishes_created_by_user_id_fkey" FOREIGN KEY ("created_by_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "date_wishes" ADD CONSTRAINT "date_wishes_last_updated_by_user_id_fkey" FOREIGN KEY ("last_updated_by_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
