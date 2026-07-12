CREATE TYPE "CoupleNoteVisibility" AS ENUM ('shared', 'private');

CREATE TABLE "couple_notes" (
  "id" TEXT NOT NULL,
  "household_id" TEXT NOT NULL,
  "author_user_id" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "content" TEXT NOT NULL,
  "category" TEXT NOT NULL,
  "visibility" "CoupleNoteVisibility" NOT NULL DEFAULT 'shared',
  "pinned" BOOLEAN NOT NULL DEFAULT false,
  "deleted_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "couple_notes_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "couple_notes_household_id_visibility_pinned_updated_at_idx" ON "couple_notes"("household_id", "visibility", "pinned", "updated_at");
CREATE INDEX "couple_notes_author_user_id_visibility_updated_at_idx" ON "couple_notes"("author_user_id", "visibility", "updated_at");
ALTER TABLE "couple_notes" ADD CONSTRAINT "couple_notes_household_id_fkey" FOREIGN KEY ("household_id") REFERENCES "households"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "couple_notes" ADD CONSTRAINT "couple_notes_author_user_id_fkey" FOREIGN KEY ("author_user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
