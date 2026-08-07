-- CreateEnum
CREATE TYPE "ReleaseAnnouncementStatus" AS ENUM ('draft', 'published', 'withdrawn');

-- CreateTable
CREATE TABLE "release_announcements" (
    "id" TEXT NOT NULL,
    "version" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "status" "ReleaseAnnouncementStatus" NOT NULL DEFAULT 'draft',
    "published_at" TIMESTAMP(3),
    "created_by_user_id" TEXT NOT NULL,
    "updated_by_user_id" TEXT NOT NULL,
    "published_by_user_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "release_announcements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "release_announcement_reads" (
    "id" TEXT NOT NULL,
    "announcement_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "read_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "release_announcement_reads_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "release_announcements_status_published_at_idx" ON "release_announcements"("status", "published_at");
CREATE INDEX "release_announcements_version_status_published_at_idx" ON "release_announcements"("version", "status", "published_at");
CREATE UNIQUE INDEX "release_announcement_reads_announcement_id_user_id_key" ON "release_announcement_reads"("announcement_id", "user_id");
CREATE INDEX "release_announcement_reads_user_id_read_at_idx" ON "release_announcement_reads"("user_id", "read_at");

-- AddForeignKey
ALTER TABLE "release_announcements" ADD CONSTRAINT "release_announcements_created_by_user_id_fkey" FOREIGN KEY ("created_by_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "release_announcements" ADD CONSTRAINT "release_announcements_updated_by_user_id_fkey" FOREIGN KEY ("updated_by_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "release_announcements" ADD CONSTRAINT "release_announcements_published_by_user_id_fkey" FOREIGN KEY ("published_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "release_announcement_reads" ADD CONSTRAINT "release_announcement_reads_announcement_id_fkey" FOREIGN KEY ("announcement_id") REFERENCES "release_announcements"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "release_announcement_reads" ADD CONSTRAINT "release_announcement_reads_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
