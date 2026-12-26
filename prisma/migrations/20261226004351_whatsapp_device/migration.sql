-- DropIndex
DROP INDEX "wa_devices_laundry_id_idx";

-- AlterTable
ALTER TABLE "wa_devices" ADD COLUMN     "next_send_at" TIMESTAMPTZ(3);

-- CreateIndex
CREATE UNIQUE INDEX "wa_devices_laundry_id_key" ON "wa_devices"("laundry_id");

