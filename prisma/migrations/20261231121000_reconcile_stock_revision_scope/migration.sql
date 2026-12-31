BEGIN;
SET LOCAL lock_timeout = '10s';

-- Reconcile databases where the stock-edits migration was recorded but the
-- older damage-only constraint is still present. Keep the original scope.
ALTER TABLE "stock_movements"
  DROP CONSTRAINT IF EXISTS "stock_revision_scope",
  ADD CONSTRAINT "stock_revision_scope" CHECK (
    "revision" = 0 OR ("revision" > 0 AND "referenceType" IN (
      'DAMAGED_PRODUCT', 'STOCK_IN', 'STOCK_OUT', 'ADJUSTMENT', 'STOCK_VERIFICATION'
    ))
  ),
  DROP CONSTRAINT IF EXISTS "damage_revision_only";

COMMIT;
