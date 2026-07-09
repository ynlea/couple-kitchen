-- CreateEnum
CREATE TYPE "HealthCycleMode" AS ENUM ('period', 'trying', 'pregnancy', 'parenting');

-- CreateEnum
CREATE TYPE "HealthCycleFlowLevel" AS ENUM ('none', 'spotting', 'light', 'medium', 'heavy');

-- CreateEnum
CREATE TYPE "HealthCyclePeriodSource" AS ENUM ('manual', 'imported', 'predicted');

-- CreateTable
CREATE TABLE "health_cycle_settings" (
    "id" TEXT NOT NULL,
    "household_id" TEXT NOT NULL,
    "mode" "HealthCycleMode" NOT NULL DEFAULT 'period',
    "timezone" TEXT NOT NULL DEFAULT 'Asia/Shanghai',
    "average_cycle_days" INTEGER NOT NULL DEFAULT 28,
    "average_period_days" INTEGER NOT NULL DEFAULT 5,
    "smart_prediction_enabled" BOOLEAN NOT NULL DEFAULT true,
    "reminders" JSONB NOT NULL DEFAULT '{}',
    "last_updated_by_user_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "health_cycle_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "health_cycle_periods" (
    "id" TEXT NOT NULL,
    "household_id" TEXT NOT NULL,
    "start_date" DATE NOT NULL,
    "end_date" DATE,
    "cycle_days" INTEGER NOT NULL,
    "period_days" INTEGER NOT NULL,
    "note" TEXT,
    "source" "HealthCyclePeriodSource" NOT NULL DEFAULT 'manual',
    "last_updated_by_user_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "health_cycle_periods_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "health_cycle_daily_logs" (
    "id" TEXT NOT NULL,
    "household_id" TEXT NOT NULL,
    "log_date" DATE NOT NULL,
    "flow_level" "HealthCycleFlowLevel",
    "pain_level" INTEGER,
    "mood" TEXT,
    "symptoms" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "discharge_type" TEXT,
    "sexual_activity" BOOLEAN,
    "bbt" DECIMAL(4,2),
    "weight" DECIMAL(5,2),
    "note" TEXT,
    "last_updated_by_user_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "health_cycle_daily_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "health_cycle_settings_household_id_key" ON "health_cycle_settings"("household_id");

-- CreateIndex
CREATE UNIQUE INDEX "health_cycle_periods_household_id_start_date_key" ON "health_cycle_periods"("household_id", "start_date");

-- CreateIndex
CREATE UNIQUE INDEX "health_cycle_daily_logs_household_id_log_date_key" ON "health_cycle_daily_logs"("household_id", "log_date");

-- AddForeignKey
ALTER TABLE "health_cycle_settings" ADD CONSTRAINT "health_cycle_settings_household_id_fkey" FOREIGN KEY ("household_id") REFERENCES "households"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "health_cycle_settings" ADD CONSTRAINT "health_cycle_settings_last_updated_by_user_id_fkey" FOREIGN KEY ("last_updated_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "health_cycle_periods" ADD CONSTRAINT "health_cycle_periods_household_id_fkey" FOREIGN KEY ("household_id") REFERENCES "households"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "health_cycle_periods" ADD CONSTRAINT "health_cycle_periods_last_updated_by_user_id_fkey" FOREIGN KEY ("last_updated_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "health_cycle_daily_logs" ADD CONSTRAINT "health_cycle_daily_logs_household_id_fkey" FOREIGN KEY ("household_id") REFERENCES "households"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "health_cycle_daily_logs" ADD CONSTRAINT "health_cycle_daily_logs_last_updated_by_user_id_fkey" FOREIGN KEY ("last_updated_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
