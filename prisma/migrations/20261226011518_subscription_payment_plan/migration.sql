-- AlterTable
ALTER TABLE "subscription_payments" ADD COLUMN     "plan_id" BIGINT NOT NULL;

-- AlterTable
ALTER TABLE "subscriptions" ADD COLUMN     "last_reminder" SMALLINT;

-- AddForeignKey
ALTER TABLE "subscription_payments" ADD CONSTRAINT "subscription_payments_plan_id_fkey" FOREIGN KEY ("plan_id") REFERENCES "plans"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

