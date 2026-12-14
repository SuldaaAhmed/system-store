BEGIN;
-- Revision zero remains unique for every original movement.
ALTER TABLE "stock_movements" ADD COLUMN "revision" INTEGER NOT NULL DEFAULT 0,
  ADD CONSTRAINT "damage_revision_only" CHECK (
    "revision" = 0 OR ("revision" > 0 AND "referenceType" = 'DAMAGED_PRODUCT')
  );
CREATE UNIQUE INDEX "movement_document_revision" ON "stock_movements"
  ("referenceType","referenceId","productId","revision");
DROP INDEX "stock_movements_referenceType_referenceId_productId_key";

-- Deploy while old writers are stopped. Ignore legacy timestamp/UUID formats.
LOCK TABLE "stock_ins", "stock_outs", "deliveries", "reservations" IN SHARE ROW EXCLUSIVE MODE;
CREATE SEQUENCE stockflow_sin_seq;
SELECT setval('stockflow_sin_seq', COALESCE(MAX(split_part("referenceNumber", '-', 2)::bigint), 0) + 1, false)
FROM "stock_ins" WHERE "referenceNumber" ~ '^SIN-[0-9]+$';
CREATE SEQUENCE stockflow_sout_seq;
SELECT setval('stockflow_sout_seq', COALESCE(MAX(split_part("referenceNumber", '-', 2)::bigint), 0) + 1, false)
FROM "stock_outs" WHERE "referenceNumber" ~ '^SOUT-[0-9]+$';
CREATE SEQUENCE stockflow_del_seq;
SELECT setval('stockflow_del_seq', COALESCE(MAX(split_part("referenceNumber", '-', 2)::bigint), 0) + 1, false)
FROM "deliveries" WHERE "referenceNumber" ~ '^DEL-[0-9]+$';
CREATE SEQUENCE stockflow_res_seq;
SELECT setval('stockflow_res_seq', COALESCE(MAX(split_part("referenceNumber", '-', 2)::bigint), 0) + 1, false)
FROM "reservations" WHERE "referenceNumber" ~ '^RES-[0-9]+$';
COMMIT;
