BEGIN;

ALTER TABLE "damaged_products" ADD COLUMN "sourceStoreName" TEXT;

ALTER TABLE "stock_outs" DROP CONSTRAINT "stock_outs_transfer_warehouses_check";
ALTER TABLE "stock_outs" ADD CONSTRAINT "stock_outs_transfer_warehouses_check" CHECK (
  "transferStatus" IS NULL OR (
    "type" = 'TRANSFER_OUT' AND "sourceWarehouseId" IS NOT NULL AND "dispatchRequestId" IS NOT NULL AND (
      ("destinationWarehouseId" IS NOT NULL AND "sourceWarehouseId" <> "destinationWarehouseId")
      OR ("destinationWarehouseId" IS NULL AND "sourceWarehouseId" = 'default-warehouse'
        AND "transferStatus" = 'DISPATCHED' AND "destinationStoreName" IS NOT NULL
        AND length(btrim("destinationStoreName")) > 0)
    )
  )
);

-- Existing linked receipts keep their recorded totals. Manual receipts may omit expected quantity.
ALTER TABLE "stock_in_items" DROP CONSTRAINT "stock_in_items_discrepancy_check";
ALTER TABLE "stock_in_items" ADD CONSTRAINT "stock_in_items_discrepancy_check" CHECK (
  "damagedQuantity" >= 0 AND "missingQuantity" >= 0 AND (
    ("damagedQuantity" = 0 AND "missingQuantity" = 0) OR (
      "receivedQuantity" >= 0 AND ("expectedQuantity" IS NULL OR
        "expectedQuantity"::bigint = "receivedQuantity"::bigint + "damagedQuantity" + "missingQuantity")
    )
  )
);
COMMIT;
