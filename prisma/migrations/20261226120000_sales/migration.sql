BEGIN;
SET LOCAL lock_timeout = '5s';
CREATE TABLE "sales" (
  "id" TEXT PRIMARY KEY,
  "name" TEXT NOT NULL,
  "phone" TEXT,
  "note" TEXT,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL
);
ALTER TABLE "stock_outs" ADD COLUMN "salesId" TEXT REFERENCES "sales"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE INDEX "stock_outs_salesId_date_idx" ON "stock_outs" ("salesId","date");
INSERT INTO "permissions" ("id","key","module","action","description","updatedAt") VALUES
('sales.read','sales.read','sales','read','View Sales',now()),
('sales.create','sales.create','sales','create','Register Sales',now()),
('sales.update','sales.update','sales','update','Edit and deactivate Sales',now());
INSERT INTO "role_permissions" ("id", "roleId", "permissionId")
SELECT r.id || '-' || p.id, r.id, p.id
FROM "roles" r CROSS JOIN "permissions" p
WHERE r."isSystem" AND r.name IN ('Super Admin', 'Admin', 'Manager')
  AND p.key IN ('sales.read', 'sales.create', 'sales.update');
COMMIT;
