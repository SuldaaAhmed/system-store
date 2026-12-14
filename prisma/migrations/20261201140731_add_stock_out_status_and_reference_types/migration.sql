-- CreateEnum
CREATE TYPE "StockOutStatus" AS ENUM ('PARTIALLY_COMPLETED', 'COMPLETED');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "ReferenceType" ADD VALUE 'DELIVERY';
ALTER TYPE "ReferenceType" ADD VALUE 'PRODUCT';

-- AlterTable
ALTER TABLE "products" ADD COLUMN     "imageUrl" TEXT,
ADD COLUMN     "sellingPrice" DOUBLE PRECISION;

-- AlterTable
ALTER TABLE "stock_outs" ADD COLUMN     "status" "StockOutStatus" NOT NULL DEFAULT 'COMPLETED';

-- CreateIndex
CREATE INDEX "stock_outs_status_idx" ON "stock_outs"("status");
