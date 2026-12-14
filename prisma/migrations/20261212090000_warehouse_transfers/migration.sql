BEGIN;

-- CreateEnum
CREATE TYPE "TransferStatus" AS ENUM ('DISPATCHED', 'PARTIALLY_RECEIVED', 'COMPLETED');

-- DropIndex
DROP INDEX "inventory_productId_key";

-- AlterTable
ALTER TABLE "inventory" ADD COLUMN     "defaultProductId" TEXT,
ADD COLUMN     "warehouseId" TEXT NOT NULL DEFAULT 'default-warehouse';

-- AlterTable
ALTER TABLE "stock_movements" ADD COLUMN     "warehouseId" TEXT NOT NULL DEFAULT 'default-warehouse';

-- AlterTable
ALTER TABLE "stock_ins" ADD COLUMN     "dispatchedTransferId" TEXT,
ADD COLUMN     "receiptRequestHash" TEXT,
ADD COLUMN     "receiptRequestId" TEXT,
ADD COLUMN     "verifiedById" TEXT;

-- AlterTable
ALTER TABLE "stock_in_items" ADD COLUMN     "damagedQuantity" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "missingQuantity" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "stock_outs" ADD COLUMN     "destinationWarehouseId" TEXT,
ADD COLUMN     "dispatchRequestHash" TEXT,
ADD COLUMN     "dispatchRequestId" TEXT,
ADD COLUMN     "driverName" TEXT,
ADD COLUMN     "driverPhone" TEXT,
ADD COLUMN     "recipientPosition" TEXT,
ADD COLUMN     "sourceWarehouseId" TEXT,
ADD COLUMN     "transferReason" TEXT,
ADD COLUMN     "transferStatus" "TransferStatus",
ADD COLUMN     "vehicleRegistration" TEXT,
ADD COLUMN     "vehicleType" TEXT;

-- AlterTable
ALTER TABLE "damaged_products" ADD COLUMN     "transferReceiptItemId" TEXT,
ADD COLUMN     "transferReference" TEXT,
ADD COLUMN     "warehouseId" TEXT NOT NULL DEFAULT 'default-warehouse';

-- CreateTable
CREATE TABLE "branches" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,

    CONSTRAINT "branches_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "warehouses" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "branchId" TEXT NOT NULL,
    "status" "RecordStatus" NOT NULL DEFAULT 'ACTIVE',

    CONSTRAINT "warehouses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "warehouse_access" (
    "userId" TEXT NOT NULL,
    "warehouseId" TEXT NOT NULL,

    CONSTRAINT "warehouse_access_pkey" PRIMARY KEY ("userId","warehouseId")
);

-- CreateIndex
CREATE UNIQUE INDEX "branches_name_key" ON "branches"("name");

-- CreateIndex
CREATE UNIQUE INDEX "warehouses_branchId_name_key" ON "warehouses"("branchId", "name");

-- CreateIndex
CREATE INDEX "warehouse_access_warehouseId_idx" ON "warehouse_access"("warehouseId");

-- CreateIndex
CREATE UNIQUE INDEX "inventory_defaultProductId_key" ON "inventory"("defaultProductId");

-- CreateIndex
CREATE INDEX "inventory_warehouseId_idx" ON "inventory"("warehouseId");

-- CreateIndex
CREATE UNIQUE INDEX "inventory_productId_warehouseId_key" ON "inventory"("productId", "warehouseId");

-- CreateIndex
CREATE INDEX "stock_movements_warehouseId_performedAt_idx" ON "stock_movements"("warehouseId", "performedAt");

-- CreateIndex
CREATE UNIQUE INDEX "stock_ins_receiptRequestId_key" ON "stock_ins"("receiptRequestId");

-- CreateIndex
CREATE INDEX "stock_ins_dispatchedTransferId_idx" ON "stock_ins"("dispatchedTransferId");

-- CreateIndex
CREATE UNIQUE INDEX "stock_outs_dispatchRequestId_key" ON "stock_outs"("dispatchRequestId");

-- CreateIndex
CREATE INDEX "stock_outs_sourceWarehouseId_date_idx" ON "stock_outs"("sourceWarehouseId", "date");

-- CreateIndex
CREATE INDEX "stock_outs_destinationWarehouseId_transferStatus_idx" ON "stock_outs"("destinationWarehouseId", "transferStatus");

-- CreateIndex
CREATE UNIQUE INDEX "damaged_products_transferReceiptItemId_key" ON "damaged_products"("transferReceiptItemId");

-- CreateIndex
CREATE INDEX "damaged_products_warehouseId_damagedAt_idx" ON "damaged_products"("warehouseId", "damagedAt");

INSERT INTO "branches" ("id", "name") VALUES ('default-branch', 'Main Branch');
INSERT INTO "warehouses" ("id", "name", "branchId")
VALUES ('default-warehouse', 'Main Warehouse', 'default-branch');

-- Existing role permissions still govern operations at the existing warehouse.
INSERT INTO "warehouse_access" ("userId", "warehouseId")
SELECT "id", 'default-warehouse' FROM "users";

UPDATE "inventory" SET "defaultProductId" = "productId";

-- Keep the existing Product.inventory relation pointed at the default balance.
CREATE FUNCTION set_default_inventory_product() RETURNS trigger LANGUAGE plpgsql AS $inventory$
BEGIN
  NEW."defaultProductId" := CASE WHEN NEW."warehouseId" = 'default-warehouse' THEN NEW."productId" ELSE NULL END;
  RETURN NEW;
END;
$inventory$;
CREATE TRIGGER set_default_inventory_product
BEFORE INSERT OR UPDATE OF "warehouseId", "productId", "defaultProductId" ON "inventory"
FOR EACH ROW EXECUTE FUNCTION set_default_inventory_product();

ALTER TABLE "stock_outs" ADD CONSTRAINT "stock_outs_transfer_warehouses_check" CHECK (
  "transferStatus" IS NULL OR (
    "type" = 'TRANSFER_OUT' AND "sourceWarehouseId" IS NOT NULL AND "destinationWarehouseId" IS NOT NULL
    AND "sourceWarehouseId" <> "destinationWarehouseId" AND "dispatchRequestId" IS NOT NULL
  )
);
ALTER TABLE "stock_ins" ADD CONSTRAINT "stock_ins_linked_receipt_check" CHECK (
  "dispatchedTransferId" IS NULL OR ("type" = 'TRANSFER_IN' AND "receiptRequestId" IS NOT NULL AND "verifiedById" IS NOT NULL)
);
ALTER TABLE "stock_in_items" ADD CONSTRAINT "stock_in_items_discrepancy_check" CHECK (
  "damagedQuantity" >= 0 AND "missingQuantity" >= 0 AND (
    ("damagedQuantity" = 0 AND "missingQuantity" = 0) OR (
      "expectedQuantity" IS NOT NULL AND "receivedQuantity" >= 0 AND
      "expectedQuantity"::bigint = "receivedQuantity"::bigint + "damagedQuantity" + "missingQuantity"
    )
  )
);

ALTER TABLE "activity_logs" ADD COLUMN "warehouseId" TEXT;
CREATE INDEX "activity_logs_warehouseId_idx" ON "activity_logs"("warehouseId");
ALTER TABLE "activity_logs" ADD CONSTRAINT "activity_logs_warehouseId_fkey"
FOREIGN KEY ("warehouseId") REFERENCES "warehouses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory" ADD CONSTRAINT "inventory_warehouseId_fkey" FOREIGN KEY ("warehouseId") REFERENCES "warehouses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory" ADD CONSTRAINT "inventory_defaultProductId_fkey" FOREIGN KEY ("defaultProductId") REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_warehouseId_fkey" FOREIGN KEY ("warehouseId") REFERENCES "warehouses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_ins" ADD CONSTRAINT "stock_ins_dispatchedTransferId_fkey" FOREIGN KEY ("dispatchedTransferId") REFERENCES "stock_outs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_ins" ADD CONSTRAINT "stock_ins_verifiedById_fkey" FOREIGN KEY ("verifiedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_outs" ADD CONSTRAINT "stock_outs_sourceWarehouseId_fkey" FOREIGN KEY ("sourceWarehouseId") REFERENCES "warehouses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_outs" ADD CONSTRAINT "stock_outs_destinationWarehouseId_fkey" FOREIGN KEY ("destinationWarehouseId") REFERENCES "warehouses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "damaged_products" ADD CONSTRAINT "damaged_products_warehouseId_fkey" FOREIGN KEY ("warehouseId") REFERENCES "warehouses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "damaged_products" ADD CONSTRAINT "damaged_products_transferReceiptItemId_fkey" FOREIGN KEY ("transferReceiptItemId") REFERENCES "stock_in_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "warehouses" ADD CONSTRAINT "warehouses_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "warehouse_access" ADD CONSTRAINT "warehouse_access_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "warehouse_access" ADD CONSTRAINT "warehouse_access_warehouseId_fkey" FOREIGN KEY ("warehouseId") REFERENCES "warehouses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

COMMIT;
