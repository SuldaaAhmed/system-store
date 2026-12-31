BEGIN;
CREATE TABLE invoice_groups (
 id TEXT PRIMARY KEY, key TEXT NOT NULL UNIQUE,
 "readyAt" TIMESTAMP(3), "updatedAt" TIMESTAMP(3) NOT NULL
);
ALTER TABLE deliveries ADD COLUMN "invoiceGroupId" TEXT;
ALTER TABLE deliveries ADD CONSTRAINT "deliveries_invoiceGroupId_fkey"
 FOREIGN KEY ("invoiceGroupId") REFERENCES invoice_groups(id) ON DELETE NO ACTION ON UPDATE NO ACTION;
CREATE INDEX "deliveries_invoiceGroupId_idx" ON deliveries("invoiceGroupId");

-- Preserve existing signed PODs. Combine compatible unsigned deliveries only.
CREATE TEMP TABLE invoice_group_candidates ON COMMIT DROP AS
SELECT d.id,
 '[' || to_json(CASE WHEN s."customerId" IS NOT NULL THEN 'customer:' || s."customerId"
 ELSE 'cash:' || lower(btrim(s."cashCustomerName")) END)::text || ',' ||
 to_json(upper(btrim(s."invoiceNumber")))::text || ']' AS key,
 d."invoiceOfficerId", p.id IS NOT NULL AS signed
FROM deliveries d JOIN stock_outs s ON s.id=d."stockOutId"
LEFT JOIN proofs_of_delivery p ON p."deliveryId"=d.id
WHERE s.type IN ('CUSTOMER','CASH_CUSTOMER')
 AND nullif(btrim(s."invoiceNumber"),'') IS NOT NULL
 AND (s."customerId" IS NOT NULL OR nullif(btrim(s."cashCustomerName"),'') IS NOT NULL);
INSERT INTO invoice_groups(id,key,"updatedAt")
SELECT 'invoice-' || md5(key),key,CURRENT_TIMESTAMP FROM invoice_group_candidates
GROUP BY key HAVING NOT bool_or(signed);
UPDATE deliveries d SET "invoiceGroupId"=g.id
FROM invoice_group_candidates c JOIN invoice_groups g ON c.key=g.key WHERE d.id=c.id;
COMMIT;
