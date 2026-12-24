ALTER TABLE stock_movements DROP CONSTRAINT IF EXISTS damage_revision_only,
 ADD CONSTRAINT stock_revision_scope CHECK (
 revision = 0 OR (revision > 0 AND "referenceType" IN ('DAMAGED_PRODUCT','STOCK_IN','STOCK_OUT','ADJUSTMENT','STOCK_VERIFICATION'))
 );
