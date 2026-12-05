-- CreateEnum
CREATE TYPE "RecipeDifficulty" AS ENUM ('easy', 'medium', 'hard');

-- CreateEnum
CREATE TYPE "IngredientCategory" AS ENUM ('produce', 'meat_egg', 'seafood', 'dairy_staple', 'seasoning', 'other');

-- CreateTable
CREATE TABLE "dish_recipes" (
    "id" TEXT NOT NULL,
    "dish_id" TEXT NOT NULL,
    "household_id" TEXT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "servings" INTEGER NOT NULL DEFAULT 2,
    "prep_minutes" INTEGER,
    "cook_minutes" INTEGER,
    "difficulty" "RecipeDifficulty",
    "source_name" TEXT,
    "source_url" TEXT,
    "notes" TEXT,
    "updated_by_user_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "dish_recipes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dish_recipe_ingredients" (
    "id" TEXT NOT NULL,
    "recipe_id" TEXT NOT NULL,
    "group_name" TEXT,
    "name" TEXT NOT NULL,
    "quantity" DECIMAL(10,2),
    "unit" TEXT,
    "quantity_text" TEXT,
    "prep_note" TEXT,
    "category" "IngredientCategory" NOT NULL DEFAULT 'other',
    "is_optional" BOOLEAN NOT NULL DEFAULT false,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "dish_recipe_ingredients_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dish_recipe_steps" (
    "id" TEXT NOT NULL,
    "recipe_id" TEXT NOT NULL,
    "section_name" TEXT,
    "instruction" TEXT NOT NULL,
    "image_url" TEXT,
    "image_object_key" TEXT,
    "tip" TEXT,
    "duration_seconds" INTEGER,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "dish_recipe_steps_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "shopping_list_items" (
    "id" TEXT NOT NULL,
    "household_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" "IngredientCategory" NOT NULL DEFAULT 'other',
    "quantity" DECIMAL(10,2),
    "unit" TEXT,
    "quantity_text" TEXT,
    "note" TEXT,
    "is_checked" BOOLEAN NOT NULL DEFAULT false,
    "checked_at" TIMESTAMP(3),
    "checked_by_user_id" TEXT,
    "is_manual" BOOLEAN NOT NULL DEFAULT false,
    "source_entries" JSONB NOT NULL DEFAULT '[]',
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "shopping_list_items_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "dish_recipes_dish_id_key" ON "dish_recipes"("dish_id");

-- CreateIndex
CREATE INDEX "dish_recipes_household_id_updated_at_idx" ON "dish_recipes"("household_id", "updated_at");

-- CreateIndex
CREATE INDEX "dish_recipe_ingredients_recipe_id_sort_order_idx" ON "dish_recipe_ingredients"("recipe_id", "sort_order");

-- CreateIndex
CREATE INDEX "dish_recipe_ingredients_name_idx" ON "dish_recipe_ingredients"("name");

-- CreateIndex
CREATE INDEX "dish_recipe_steps_recipe_id_sort_order_idx" ON "dish_recipe_steps"("recipe_id", "sort_order");

-- CreateIndex
CREATE INDEX "shopping_list_items_household_id_is_checked_category_sort_o_idx" ON "shopping_list_items"("household_id", "is_checked", "category", "sort_order");

-- AddForeignKey
ALTER TABLE "dish_recipes" ADD CONSTRAINT "dish_recipes_dish_id_fkey" FOREIGN KEY ("dish_id") REFERENCES "dishes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dish_recipes" ADD CONSTRAINT "dish_recipes_household_id_fkey" FOREIGN KEY ("household_id") REFERENCES "households"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dish_recipes" ADD CONSTRAINT "dish_recipes_updated_by_user_id_fkey" FOREIGN KEY ("updated_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dish_recipe_ingredients" ADD CONSTRAINT "dish_recipe_ingredients_recipe_id_fkey" FOREIGN KEY ("recipe_id") REFERENCES "dish_recipes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dish_recipe_steps" ADD CONSTRAINT "dish_recipe_steps_recipe_id_fkey" FOREIGN KEY ("recipe_id") REFERENCES "dish_recipes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shopping_list_items" ADD CONSTRAINT "shopping_list_items_household_id_fkey" FOREIGN KEY ("household_id") REFERENCES "households"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shopping_list_items" ADD CONSTRAINT "shopping_list_items_checked_by_user_id_fkey" FOREIGN KEY ("checked_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
