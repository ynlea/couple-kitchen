-- Keep the ordered gallery cover byte-for-byte compatible with the legacy
-- cover fields after the initial backfill normalized surrounding whitespace.
UPDATE "dish_images" AS gallery
SET
    "image_url" = dish."image_url",
    "image_object_key" = dish."image_object_key"
FROM "dishes" AS dish
WHERE gallery."dish_id" = dish."id"
  AND gallery."sort_order" = 0
  AND NULLIF(BTRIM(dish."image_url"), '') IS NOT NULL
  AND (
      gallery."image_url" IS DISTINCT FROM dish."image_url"
      OR gallery."image_object_key" IS DISTINCT FROM dish."image_object_key"
  );
