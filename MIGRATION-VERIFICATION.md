# StockFlow migration rehearsal and release guide

14 December 2026. Only isolated local PostgreSQL 18 was tested. No production or Neon connection. No real correction.

## Diagnosis and evidence

The daily report requires stock_out_corrections to restate an original issue using its replacement product. With eight migrations the actual report raised P2010 / 42P01. With eleven it showed 10 received and 10 closing for the fixture and Prisma counted zero corrections. The authenticated report and separate corrected-issue tests passed. The route still reports errors and uses its existing repeatable-read snapshot. This does not establish the remote migration history or resolve unrelated pool timeouts.

The other problem was mixed timestamp/UUID and sequence allocation. Scanned 306 src TS/TSX files. All changed writers now allocate inside their existing transaction. PostgreSQL nextval coordinates processes. Rollback leaves gaps. Never recycle them. Five digits is a minimum.

## Files and creation paths

- src/lib/reference-number.ts accepts a query-capable Prisma client or transaction and checks the returned value. src/services/reference-generator.service.ts forwards the optional client to the same generator.
- src/modules/stock-in/stock-in.service.ts uses generateModuleReference for SIN. src/modules/stock-out/stock-out.service.ts uses it for SOUT and DEL.
- src/modules/reservations/reservation.service.ts calls generateReferenceNumber for RES and completion SOUT.
- Each following route under src/app/api/v1 calls generateReferenceNumber with tx.
  - stock-in/new-stock/route.ts, stock-in/opening-balance/route.ts and stock-in/customer-return/route.ts allocate SIN.
  - stock-out/customer/route.ts and stock-out/cash-customer/route.ts allocate SOUT and optional nested DEL. stock-out/sample/route.ts allocates SOUT.
  - reservations/route.ts allocates RES. reservations/[id]/complete/route.ts allocates SOUT.
- tests/e2e/inventory-integrity.test.ts adds route, legacy SI, contention, rollback and revision checks. This guide is new.

Stock In, Stock Out and delivery collection GETs allocate nothing. Transfer service retains TIN/TOUT date and UUID references. ADJ, DMG and SV have independent namespaces outside these migrations. Authentication timestamps, request IDs and correction UUIDs remain unchanged.

## Unchanged migrations, each deployed successfully

1. 20261213153000_stock_integrity adds non-null revision default 0. Only damage permits positive revisions. The prior unique index on three required columns protects the initial all-zero set. The new four-column unique index is built first. ALTER locks movements exclusively. SHARE ROW EXCLUSIVE prevents concurrent document writes during initialization through commit. Drain old processes before taking locks. Numeric-only suffixes use max plus one with setval(...,false). SI and extra hyphen suffixes cannot equal emitted strings. Pure numeric timestamps advance the sequence.
2. 20261213163000_store_profile adds nullable text tagline, website, timezone, openingTime and closingTime in one ALTER. Existing values survived.
3. 20261213170000_stock_out_corrections adds the enum value without using it until commit. Verified 13 required columns, primary key, unique requestId and five unique foreign keys to item, three movements and audit. All restrict deletion and cascade key updates. The check requires three different movement IDs. The serializable route commits audit and postings together. Foreign keys alone cannot validate JSON or prevent privileged manual edits. Restrict direct writes.

## Results

Prisma validate, generate (7.10.1), tsc --noEmit --incremental false and migrate diff --from-config-datasource --to-schema prisma/schema.prisma --exit-code exited 0. Status showed exactly three pending before deployment, then current. Repeat deploy applied none. All 11 finished migration SHA-256 checksums matched local files. Catalog checks confirmed SQL-only constraints and sequences.

Pre and post counts and hashes of pre-existing columns matched across 32 business tables. One row each in branches, customers, deliveries, delivery_staff, products, reservations, stock_movements, store_settings, users and warehouses, three stock_ins, two stock_outs, all others empty. First calls returned SIN-00008, SOUT-00042, DEL-1730000000001 and RES-00013. Three Node processes allocated 300 distinct references. No document duplicates.

Node test with in-memory TypeScript transpilation and isolated databases passed 11 cases across all 10 e2e files after fixture setup. Daily movement requires dashboard-fixture and user management requires seeded roles and permissions. Inventory tests cover all four generators, abandoned allocations and 32 concurrent calls per type. Correction tests cover permissions, rollback, replay, audit, movements and reconciliation. Some runs emitted a pg concurrent-query deprecation warning. No hosted latency or production load test.

## Release procedure for an authorized operator

1. Git showed **all eleven migration SQL files untracked**. Review and include them, the migration lock, schema, config and application dependencies in the release. Verify the built artifact contains the exact tested migration bytes. Never rewrite previously applied SQL.
2. Take a recoverable backup and rehearse on a fresh private clone. Verify branch ID and direct endpoint against the provider console independently before any connection. Use a dedicated shell with DATABASE_URL injected from the verified target secret. Never rely on .env.local. Run from system-store. Confirm identity again with the queries below. Stop on unexpected history, incomplete migrations, schema drift, missing old unique index, duplicates, errors or insufficient bigint headroom.
3. After separate production authorization repeat target verification and preflight for that environment. Pause all writers, workers and old app instances, drain transactions and capture baseline counts and hashes. Plan for blocking DDL. Run the deployment once from one runner. No reset, db push, seed, manual history changes or real corrections.
4. Verify history, schema, counts, hashes, constraints and next values before resuming traffic. Check sequence USAGE as the runtime role. Grant least privilege through the DBA if necessary. Deploy the matching generated client and backend, smoke-test authenticated report and historical details read-only, then resume gradually. Monitor P2010, P2002, pool errors and lock waits. Keep manual numeric imports paused unless sequences are reconciled.
5. On failure keep writes stopped. Inspect migration logs and actual catalog state. Earlier migrations may already have committed. Rehearse a forward repair on a clone. Restore only under an approved recovery plan. Never reset a sequence to fill gaps.

PowerShell commands for an independently verified target, run separately and inspect each result. Status before deployment may exit 1 for exactly the expected pending list.

~~~powershell
if (-not $env:DATABASE_URL) { throw 'Missing verified target' }
if (([uri]$env:DATABASE_URL).Host -ne $env:VERIFIED_DIRECT_HOST) { throw 'Unexpected host' }
npx.cmd prisma validate
npx.cmd prisma generate
npx.cmd tsc --noEmit --incremental false
npx.cmd prisma migrate status
# Stop here for preflight and approval.
npx.cmd prisma migrate deploy
npx.cmd prisma migrate status
npx.cmd prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --exit-code
~~~

Preflight in psql on that same verified target. The three-column duplicate query applies before stock_integrity only. Expect no groups and a valid unique index. Expect minimum_next below 9223372036854775807 for each populated namespace. Empty namespaces start at one.

~~~sql
SELECT current_database(),current_user,current_schema(),inet_server_addr(),inet_server_port();
SELECT migration_name,checksum,finished_at,rolled_back_at FROM _prisma_migrations ORDER BY started_at;
SELECT "referenceType","referenceId","productId",count(*) FROM stock_movements
GROUP BY 1,2,3 HAVING count(*)>1;
SELECT indisvalid,indisunique,pg_get_indexdef(indexrelid) FROM pg_index
WHERE indexrelid='"stock_movements_referenceType_referenceId_productId_key"'::regclass;
WITH refs(prefix,ref) AS (
 SELECT 'SIN',"referenceNumber" FROM stock_ins UNION ALL
 SELECT 'SOUT',"referenceNumber" FROM stock_outs UNION ALL
 SELECT 'DEL',"referenceNumber" FROM deliveries UNION ALL
 SELECT 'RES',"referenceNumber" FROM reservations
)
SELECT prefix,count(*),count(*)-count(DISTINCT ref) AS duplicates,
 count(*) FILTER (WHERE ref !~ ('^'||prefix||'-[0-9]+$')) AS other_formats,
 coalesce(max(split_part(ref,'-',2)::numeric)
 FILTER (WHERE ref ~ ('^'||prefix||'-[0-9]+$')),0)+1 AS minimum_next
FROM refs GROUP BY prefix;
~~~

Run before and after in psql. Compare output with writers paused. For large tables stream sorted rows to a client-side digest instead of aggregating entire tables in server memory.

~~~sql
SELECT format('SELECT %L,count(*) FROM %I',tablename,tablename)
FROM pg_tables WHERE schemaname='public' AND tablename NOT IN ('_prisma_migrations','stock_out_corrections') ORDER BY tablename \gexec
~~~

After deployment repeat the history and namespace checks. Verify next values meet the minima without calling nextval. Expect no audit mismatch rows.

~~~sql
SELECT conname,convalidated,pg_get_constraintdef(oid)
FROM pg_constraint WHERE conrelid='stock_out_corrections'::regclass
 OR conname='damage_revision_only';
SELECT indexdef FROM pg_indexes WHERE indexname='movement_document_revision';
SELECT sequence_name,has_sequence_privilege(sequence_name,'USAGE')
FROM information_schema.sequences WHERE sequence_schema='public' AND sequence_name LIKE 'stockflow%';
SELECT 'SIN',last_value::numeric+is_called::int FROM stockflow_sin_seq UNION ALL
SELECT 'SOUT',last_value::numeric+is_called::int FROM stockflow_sout_seq UNION ALL
SELECT 'DEL',last_value::numeric+is_called::int FROM stockflow_del_seq UNION ALL
SELECT 'RES',last_value::numeric+is_called::int FROM stockflow_res_seq;
SELECT c.id FROM stock_out_corrections c JOIN activity_logs a ON a.id=c."auditId"
JOIN stock_out_items i ON i.id=c."itemId"
WHERE a."referenceId" IS DISTINCT FROM i."stockOutId"
 OR a."newData"->>'correctionId' IS DISTINCT FROM c.id
 OR a."newData"->>'movementId' IS DISTINCT FROM c."replacementId"
 OR a."newData"->>'reversalId' IS DISTINCT FROM c."reversalId";
~~~
