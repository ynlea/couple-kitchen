-- CreateTable
CREATE TABLE "dish_images" (
    "id" TEXT NOT NULL,
    "dish_id" TEXT NOT NULL,
    "image_url" TEXT NOT NULL,
    "image_object_key" TEXT,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "dish_images_pkey" PRIMARY KEY ("id")
);

-- Backfill each existing nonblank cover without changing the legacy columns.
INSERT INTO "dish_images" (
    "id",
    "dish_id",
    "image_url",
    "image_object_key",
    "sort_order",
    "created_at",
    "updated_at"
)
SELECT
    'backfill_' || md5("id"),
    "id",
    BTRIM("image_url"),
    NULLIF(BTRIM("image_object_key"), ''),
    0,
    "created_at",
    "updated_at"
FROM "dishes"
WHERE NULLIF(BTRIM("image_url"), '') IS NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "dish_images_dish_id_sort_order_key" ON "dish_images"("dish_id", "sort_order");

-- CreateIndex
CREATE INDEX "dish_reviews_household_id_dish_id_updated_at_id_idx" ON "dish_reviews"("household_id", "dish_id", "updated_at", "id");

-- CreateIndex
CREATE INDEX "dish_reviews_household_id_dish_id_rating_updated_at_id_idx" ON "dish_reviews"("household_id", "dish_id", "rating", "updated_at", "id");

-- AddForeignKey
ALTER TABLE "dish_images" ADD CONSTRAINT "dish_images_dish_id_fkey" FOREIGN KEY ("dish_id") REFERENCES "dishes"("id") ON DELETE CASCADE ON UPDATE CASCADE;
