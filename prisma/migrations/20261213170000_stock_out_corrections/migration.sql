BEGIN;
ALTER TYPE "ReferenceType" ADD VALUE 'STOCK_OUT_CORRECTION';
CREATE TABLE "stock_out_corrections" (
  "id" TEXT PRIMARY KEY,
  "requestId" TEXT NOT NULL UNIQUE,
  "requestHash" TEXT NOT NULL,
  "postedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "issueDate" TIMESTAMP(3) NOT NULL,
  "reference" TEXT NOT NULL,
  "reason" TEXT NOT NULL,
  "snapshot" JSONB NOT NULL,
  "itemId" TEXT NOT NULL UNIQUE REFERENCES "stock_out_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "originalId" TEXT NOT NULL UNIQUE REFERENCES "stock_movements"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "reversalId" TEXT NOT NULL UNIQUE REFERENCES "stock_movements"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "replacementId" TEXT NOT NULL UNIQUE REFERENCES "stock_movements"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "auditId" TEXT NOT NULL UNIQUE REFERENCES "activity_logs"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CHECK ("originalId" <> "reversalId" AND "originalId" <> "replacementId" AND "replacementId" <> "reversalId")
);
COMMIT;
