-- AlterTable
ALTER TABLE "laundries" ADD COLUMN     "invoice_period" VARCHAR(4) NOT NULL DEFAULT '',
ADD COLUMN     "invoice_sequence" INTEGER NOT NULL DEFAULT 0;
