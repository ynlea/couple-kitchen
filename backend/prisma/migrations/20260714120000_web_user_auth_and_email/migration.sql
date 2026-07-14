-- CreateEnum
CREATE TYPE "PlatformRole" AS ENUM ('none', 'admin');

-- CreateEnum
CREATE TYPE "WebLoginTicketStatus" AS ENUM ('pending', 'confirmed', 'expired', 'rejected', 'consumed');

-- CreateEnum
CREATE TYPE "EmailVerificationPurpose" AS ENUM ('bind_email', 'register', 'reset_password');

-- AlterTable
ALTER TABLE "users"
ADD COLUMN "email" TEXT,
ADD COLUMN "email_verified_at" TIMESTAMP(3),
ADD COLUMN "password_hash" TEXT,
ADD COLUMN "platform_role" "PlatformRole" NOT NULL DEFAULT 'none';

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- Drop household admin credential columns
ALTER TABLE "households"
DROP COLUMN IF EXISTS "admin_credential_hash",
DROP COLUMN IF EXISTS "admin_credential_updated_at";

-- One user one household at DB layer
CREATE UNIQUE INDEX "household_members_user_id_key" ON "household_members"("user_id");

-- CreateTable
CREATE TABLE "web_login_tickets" (
    "id" TEXT NOT NULL,
    "status" "WebLoginTicketStatus" NOT NULL DEFAULT 'pending',
    "reject_reason" TEXT,
    "confirmed_by_user_id" TEXT,
    "access_token" TEXT,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "confirmed_at" TIMESTAMP(3),
    "consumed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "web_login_tickets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "email_verification_codes" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "purpose" "EmailVerificationPurpose" NOT NULL,
    "code_hash" TEXT NOT NULL,
    "user_id" TEXT,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "consumed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "email_verification_codes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "web_login_tickets_status_expires_at_idx" ON "web_login_tickets"("status", "expires_at");

-- CreateIndex
CREATE INDEX "email_verification_codes_email_purpose_created_at_idx" ON "email_verification_codes"("email", "purpose", "created_at");

-- AddForeignKey
ALTER TABLE "web_login_tickets" ADD CONSTRAINT "web_login_tickets_confirmed_by_user_id_fkey" FOREIGN KEY ("confirmed_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "email_verification_codes" ADD CONSTRAINT "email_verification_codes_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
