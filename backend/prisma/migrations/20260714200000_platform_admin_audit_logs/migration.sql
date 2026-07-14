-- CreateTable
CREATE TABLE "platform_admin_audit_logs" (
    "id" TEXT NOT NULL,
    "actor_user_id" TEXT NOT NULL,
    "target_user_id" TEXT,
    "action" TEXT NOT NULL,
    "from_value" TEXT,
    "to_value" TEXT,
    "ip" TEXT,
    "user_agent" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "platform_admin_audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "platform_admin_audit_logs_actor_user_id_created_at_idx" ON "platform_admin_audit_logs"("actor_user_id", "created_at");

-- CreateIndex
CREATE INDEX "platform_admin_audit_logs_target_user_id_created_at_idx" ON "platform_admin_audit_logs"("target_user_id", "created_at");

-- CreateIndex
CREATE INDEX "platform_admin_audit_logs_action_created_at_idx" ON "platform_admin_audit_logs"("action", "created_at");

-- AddForeignKey
ALTER TABLE "platform_admin_audit_logs" ADD CONSTRAINT "platform_admin_audit_logs_actor_user_id_fkey" FOREIGN KEY ("actor_user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "platform_admin_audit_logs" ADD CONSTRAINT "platform_admin_audit_logs_target_user_id_fkey" FOREIGN KEY ("target_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
