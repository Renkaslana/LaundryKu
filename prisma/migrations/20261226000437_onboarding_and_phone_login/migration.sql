-- AlterTable
ALTER TABLE "laundries" ADD COLUMN     "onboarded_at" TIMESTAMPTZ(3),
ADD COLUMN     "opening_hours" VARCHAR(100);
-- CreateIndex
CREATE UNIQUE INDEX "users_phone_key" ON "users"("phone");
