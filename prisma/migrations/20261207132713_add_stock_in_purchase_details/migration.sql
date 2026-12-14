/*
  Warnings:

  - Made the column `referenceId` on table `activity_logs` required. This step will fail if there are existing NULL values in that column.

*/
-- AlterEnum
ALTER TYPE "StockInType" ADD VALUE 'OPENING_BALANCE';

-- AlterTable
ALTER TABLE "activity_logs" ALTER COLUMN "referenceId" SET NOT NULL;

-- AlterTable
ALTER TABLE "stock_ins" ADD COLUMN     "invoiceNumber" TEXT,
ADD COLUMN     "supplierName" TEXT;
