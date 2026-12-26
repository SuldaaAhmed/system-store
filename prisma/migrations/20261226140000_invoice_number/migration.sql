BEGIN;
SET LOCAL lock_timeout = '5s';
ALTER TABLE "stock_outs" ADD COLUMN "invoiceNumber" TEXT;
COMMIT;
