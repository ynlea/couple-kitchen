-- AlterTable
ALTER TABLE "households"
ADD COLUMN "admin_credential_hash" TEXT,
ADD COLUMN "admin_credential_updated_at" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "dish_categories"
ADD COLUMN "archived_at" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "dishes"
ADD COLUMN "archived_at" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "uploaded_objects"
ALTER COLUMN "owner_user_id" DROP NOT NULL;
