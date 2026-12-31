BEGIN;
SET LOCAL lock_timeout = '10s';
ALTER TABLE "stock_out_items" ADD COLUMN "bonusQuantity" INTEGER NOT NULL DEFAULT 0, ADD COLUMN "bonusReason" TEXT;
ALTER TABLE "stock_out_items" ADD CONSTRAINT "stock_out_bonus_valid" CHECK ("bonusQuantity" >= 0 AND ("bonusQuantity" = 0 AND "bonusReason" IS NULL OR "bonusQuantity" > 0 AND "bonusQuantity" < "quantity" AND "bonusReason" IS NOT NULL AND length(trim("bonusReason")) BETWEEN 1 AND 500));
COMMIT;
