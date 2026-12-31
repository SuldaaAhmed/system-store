BEGIN;
CREATE TABLE invoice_officers (
 id TEXT PRIMARY KEY, "userId" TEXT NOT NULL UNIQUE REFERENCES users(id),
 "fullName" TEXT NOT NULL, phone TEXT NOT NULL, active BOOLEAN NOT NULL DEFAULT true
);
ALTER TABLE deliveries ADD COLUMN "invoiceOfficerId" TEXT REFERENCES invoice_officers(id);
CREATE INDEX deliveries_invoice_officer_idx ON deliveries("invoiceOfficerId");
CREATE TABLE proofs_of_delivery (
 id TEXT PRIMARY KEY, "deliveryId" TEXT NOT NULL UNIQUE REFERENCES deliveries(id),
 "receivedBy" TEXT NOT NULL, "submittedById" TEXT NOT NULL,
 "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "storageKey" TEXT NOT NULL UNIQUE, "templateVersion" TIMESTAMP(3) NOT NULL
);
CREATE TABLE pod_templates (
 id TEXT PRIMARY KEY DEFAULT 'default', x DOUBLE PRECISION NOT NULL, y DOUBLE PRECISION NOT NULL,
 width DOUBLE PRECISION NOT NULL, height DOUBLE PRECISION NOT NULL, "updatedAt" TIMESTAMP(3) NOT NULL
);
INSERT INTO permissions (id,key,module,action,description,"updatedAt")
VALUES ('pod-read','pod.read','pod','read','View assigned invoices and POD',CURRENT_TIMESTAMP),
 ('pod-create','pod.create','pod','create','Submit proof of delivery',CURRENT_TIMESTAMP),
 ('pod-manage','pod.manage','pod','manage','Manage invoice officers and template',CURRENT_TIMESTAMP)
ON CONFLICT (key) DO NOTHING;
INSERT INTO roles (id,name,description,"isSystem",status,"updatedAt")
VALUES ('invoice-officer-role','Invoice Officer','Collect customer signatures',false,'ACTIVE',CURRENT_TIMESTAMP)
ON CONFLICT (name) DO NOTHING;
INSERT INTO role_permissions(id,"roleId","permissionId")
SELECT 'invoice-officer-' || p.id, r.id, p.id FROM roles r CROSS JOIN permissions p
WHERE r.name='Invoice Officer' AND p.key IN ('pod.read','pod.create')
ON CONFLICT ("roleId","permissionId") DO NOTHING;
COMMIT;
