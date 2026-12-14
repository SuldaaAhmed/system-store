import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { NextRequest } from "next/server";

test("stock invariants, retries, contention and rollback on isolated PostgreSQL", async () => {
  const url = new URL(process.env.DATABASE_URL ?? "");
  assert.equal(url.hostname, "127.0.0.1");
  assert.match(url.pathname, /^\/stockflow_integrity_test_[a-f0-9]+$/);
  const { prisma } = await import("@/lib/prisma");
  const { createSession } = await import("@/lib/session");
  const { generateReferenceNumber } = await import("@/lib/reference-number");
  const { getStockBalance, activeHold } = await import("@/services/stock-calculation.service");
  const opening = await import("@/app/api/v1/stock-in/opening-balance/route");
  const returns = await import("@/app/api/v1/stock-in/customer-return/route");
  const customer = await import("@/app/api/v1/stock-out/customer/route");
  const cash = await import("@/app/api/v1/stock-out/cash-customer/route");
  const sample = await import("@/app/api/v1/stock-out/sample/route");
  const list = await import("@/app/api/v1/stock-out/route");
  const products = await import("@/app/api/v1/products/route");
  const reserve = await import("@/app/api/v1/reservations/route");
  const complete = await import("@/app/api/v1/reservations/[id]/complete/route");
  const cancel = await import("@/app/api/v1/reservations/[id]/cancel/route");
  const damage = await import("@/app/api/v1/damaged-products/route");
  const correct = await import("@/app/api/v1/damaged-products/[id]/route");
  const approve = await import("@/app/api/v1/adjustments/[id]/approve/route");
  const edit = await import("@/app/api/v1/adjustments/[id]/route");
  const options = await import("@/app/api/v1/stock-out/transfer-out/route");
  try {
    const role = await prisma.role.create({ data: { name: "Super Admin", isSystem: true } });
    const actor = await prisma.user.create({ data: { username: "fixture", roleId: role.id } });
    const { token } = await createSession(actor.id);
    const buyer = await prisma.customer.create({ data: { fullName: "Buyer", phone: "0700000000" } });
    const customerId = buyer.id;
    const productId = (await prisma.product.create({ data: { name: "Fixture" } })).id;
    const req = (path: string, body?: object, key: string = randomUUID(), method = body ? "POST" : "GET") =>
      new NextRequest("http://localhost/api/v1/" + path, { method,
        headers: { cookie: "store_session=" + token, "Idempotency-Key": key, "Content-Type": "application/json" },
        body: body && JSON.stringify(body) });
    const context = (id: string) => ({ params: Promise.resolve({ id }) });
    const result = async (response: Response, status = 201) => {
      assert.equal(response.status, status, await response.clone().text());
      return (await response.json()).data;
    };
    const openKey = randomUUID();
    const open = (key: string) => opening.POST(req("stock-in/opening-balance", { productId, quantity: 100 }, key));
    const original = await result(await open(openKey));
    assert.equal((await result(await open(openKey), 200)).id, original.id);
    assert.equal((await open(randomUUID())).status, 409);
    const hold = async (quantity: number) => result(await reserve.POST(req("reservations", {
      customerId, items: [{ productId, quantity }],
    })));
    const first = await hold(80);
    const sampleData = { sampleTakenBy: "Operator", sampleGivenTo: "Recipient", samplePurpose: "Display" };
    const staff = await prisma.deliveryStaff.create({ data: { fullName: "Courier", phone: "0711111111" } });
    const operations = [
      (quantity: number, key: string) => customer.POST(req("stock-out/customer", { productId, customerId, quantity, deliveryStaffId: staff.id }, key)),
      (quantity: number, key: string) => cash.POST(req("stock-out/cash-customer", { productId, quantity }, key)),
      (quantity: number, key: string) => sample.POST(req("stock-out/sample", { productId, quantity, ...sampleData }, key)),
    ];
    for (const issue of operations) assert.equal((await issue(21, randomUUID())).status, 400);
    assert.equal((await result(await products.GET(req("products")), 200))[0].availableQuantity, 20);
    assert.equal((await result(await options.GET(req("stock-out/transfer-out")), 200)).products[0].availableQuantity, 20);
    const boundary = new Date();
    await prisma.reservation.update({ where: { id: first.id }, data: { expiresAt: boundary } });
    assert.equal(await prisma.reservation.count({ where: activeHold(boundary) }), 0);
    assert.equal((await getStockBalance(productId)).availableQuantity, 100);
    const patch = (path: string, body: object = {}) => req(path, body, randomUUID(), "PATCH");
    assert.equal((await complete.PATCH(patch("complete"), context(first.id))).status, 409);
    const second = await hold(80);
    await result(await cancel.PATCH(patch("cancel"), context(second.id)), 200);
    assert.equal((await getStockBalance(productId)).availableQuantity, 100);
    const third = await hold(10);
    const completions = await Promise.all([1, 2].map(() => complete.PATCH(patch("complete"), context(third.id))));
    assert.equal(completions.filter(r => r.ok).length, 1);
    assert.equal((await getStockBalance(productId)).availableQuantity, 90);
    for (const issue of operations) {
      const key = randomUUID();
      const initial = await result(await issue(2, key));
      assert.equal((await result(await issue(2, key), 200)).id, initial.id);
      assert.equal((await issue(3, key)).status, 409);
    }
    assert.equal((await getStockBalance(productId)).currentQuantity, 84);
    const retKey = randomUUID();
    const giveBack = () => returns.POST(req("stock-in/customer-return",
      { productId, customerId, returnReason: "Unused", quantity: 5 }, retKey));
    await result(await giveBack());
    await result(await giveBack(), 200);
    const held = [await hold(40), await hold(44)];
    const details = await import("@/app/api/v1/reservations/[id]/route");
    const checkShortage = async (expected: number) => {
      const listed = await result(await reserve.GET(req("reservations")), 200);
      assert.equal(listed.filter((r: { shortages: unknown[] }) => r.shortages.length).length, expected ? 2 : 0);
      for (const row of held) {
        const info = await result(await details.GET(req("reservations/" + row.id), context(row.id)), 200);
        assert.equal(info.shortages[0]?.shortage ?? 0, expected);
        assert.equal(info.status, "ACTIVE");
        assert.equal(info.items[0].quantity, row.items[0].quantity);
        if (expected) assert.equal((await complete.PATCH(patch("complete"), context(row.id))).status, 409);
      }
    };
    const damaged = await result(await damage.POST(req("damaged-products", { productId, quantity: 10, reason: "Broken" })));
    await checkShortage(5);
    const restrictedRole = await prisma.role.create({ data: { name: "No stock permissions" } });
    const restricted = await prisma.user.create({ data: { username: "restricted", roleId: restrictedRole.id } });
    const restrictedSession = await createSession(restricted.id);
    for (const handler of [complete.PATCH, cancel.PATCH, correct.PATCH]) {
      const request = patch("restricted", { quantity: 4 });
      request.cookies.set("store_session", restrictedSession.token);
      const id = handler === correct.PATCH ? damaged.id : held[0].id;
      assert.equal((await handler(request, context(id))).status, 403);
    }
    const loss = await prisma.adjustment.create({ data: { referenceNumber: "LOSS", direction: "DECREASE",
      reason: "Loss", createdById: actor.id, items: { create: { productId, quantity: 1 } } } });
    await result(await approve.PATCH(patch("approve"), context(loss.id)), 200);
    await checkShortage(6);
    const audit = await prisma.activityLog.findFirstOrThrow({ where: { referenceId: loss.id } });
    for (const row of held) assert.ok(JSON.stringify(audit.newData).includes(row.id));
    await result(await correct.PATCH(patch("damaged-products", { quantity: 4 }), context(damaged.id)), 200);
    await checkShortage(0);
    for (const row of held) await result(await cancel.PATCH(patch("cancel"), context(row.id)), 200);
    for (const quantity of [7, 7, 12]) await result(await correct.PATCH(patch("damaged-products", { quantity }), context(damaged.id)), 200);
    const moves = await prisma.stockMovement.findMany({ where: { referenceId: damaged.id }, orderBy: { revision: "asc" } });
    assert.deepEqual(moves.map(m => [m.revision, m.direction, m.quantity]), [[0,"OUT",10],[1,"IN",6],[2,"OUT",3],[3,"OUT",5]]);
    assert.equal((await getStockBalance(productId)).currentQuantity, 76);
    const adjustment = await prisma.adjustment.create({ data: { referenceNumber: "TEST", direction: "INCREASE",
      reason: "Count", createdById: actor.id, items: { create: { productId, quantity: 4 } } } });
    const approvals = await Promise.all([1, 2].map(() => approve.PATCH(patch("approve"), context(adjustment.id))));
    assert.equal(approvals.filter(r => r.ok).length, 1);
    assert.equal((await edit.PATCH(patch("edit", { reason: "late" }), context(adjustment.id))).status, 409);
    assert.equal((await getStockBalance(productId)).currentQuantity, 80);
    const incoming = await import("@/app/api/v1/stock-in/new-stock/route");
    const other = await prisma.product.create({ data: { name: "Supplier fixture" } });
    await result(await incoming.POST(req("stock-in/new-stock", {
      productId: other.id, quantity: 4, supplierName: "Supplier",
    })));
    assert.equal((await getStockBalance(other.id)).currentQuantity, 4);
    for (const [type, prefix, docs] of [
      ["STOCK_IN", "SIN", await prisma.stockIn.findMany()],
      ["STOCK_OUT", "SOUT", await prisma.stockOut.findMany()],
      ["RESERVATION", "RES", await prisma.reservation.findMany()],
      ["DELIVERY", "DEL", await prisma.delivery.findMany()],
    ] as const) {
      assert.ok(docs.length > 0, type);
      const format = new RegExp("^" + prefix + "-[0-9]{5,}$");
      const existing = docs.map(row => row.referenceNumber);
      let abandoned = "";
      await assert.rejects(prisma.$transaction(async tx => {
        abandoned = await generateReferenceNumber(type, tx);
        throw new Error("rollback reference");
      }), /rollback reference/);
      const refs = await Promise.all(Array.from({ length: 32 }, () => generateReferenceNumber(type)));
      const all = [...existing, abandoned, ...refs];
      for (const ref of all) assert.match(ref, format);
      assert.equal(new Set(all).size, all.length);
    }
    const legacy = await prisma.stockIn.create({ data: {
      referenceNumber: "SI-1710000000000-ABCD1234", type: "NEW_STOCK", receivedById: actor.id,
    } });
    assert.match(await generateReferenceNumber("STOCK_IN"), /^SIN-[0-9]{5,}$/);
    assert.equal((await prisma.stockIn.findUniqueOrThrow({ where: { id: legacy.id } })).referenceNumber,
      legacy.referenceNumber);
    const receipt = await prisma.stockMovement.findFirstOrThrow({ where: { referenceType: "STOCK_IN" } });
    assert.equal(receipt.revision, 0);
    await assert.rejects(prisma.stockMovement.create({ data: { ...receipt, id: randomUUID(), revision: 1 } }),
      /damage_revision_only|check constraint/i);
    await assert.rejects(prisma.stockMovement.create({ data: { ...moves[1], id: randomUUID() } }), { code: "P2002" });
    const concurrentKey = randomUUID();
    await Promise.all([1,2].map(() => operations[1](1, concurrentKey)));
    assert.equal((await getStockBalance(productId)).currentQuantity, 79);
    const times = [];
    for (let i = 0; i < 10; i++) {
      const start = performance.now();
      await result(await list.GET(req("stock-out?page=1&limit=10")), 200);
      times.push(Math.round(performance.now() - start));
    }
    console.log("In-process list milliseconds", times);
    const counts = await import("@/app/api/v1/verifications/route");
    const reviewCount = await import("@/app/api/v1/verifications/[id]/review/route");
    const applyCount = await import("@/app/api/v1/verifications/[id]/approve/route");
    const submitCount = (physicalQuantity: number | null) =>
      counts.POST(req("verifications", { items: [{ productId, physicalQuantity }] }));
    assert.equal((await submitCount(null)).status, 400);
    const count = await result(await submitCount(0));
    assert.equal(count.items[0].difference, -79);
    const apply = (id: string) => applyCount.PATCH(patch("approve"), context(id));
    const review = (id: string) => reviewCount.PATCH(patch("review"), context(id));
    assert.equal((await apply(count.id)).status, 409);
    const stale = await result(await submitCount(50));
    const commitment = await hold(20);
    for (const row of [count, stale]) await result(await review(row.id), 200);
    const denied = patch("approve");
    denied.cookies.set("store_session", restrictedSession.token);
    assert.equal((await applyCount.PATCH(denied, context(count.id))).status, 403);
    assert.equal((await getStockBalance(productId)).currentQuantity, 79);
    const race = await Promise.all([apply(count.id), apply(count.id)]);
    assert.deepEqual(race.map(r => r.status).sort(), [200, 409]);
    assert.equal((await apply(count.id)).status, 409);
    assert.equal((await apply(stale.id)).status, 409);
    assert.equal((await getStockBalance(productId)).currentQuantity, 0);
    assert.equal(await prisma.stockMovement.count({ where: { referenceId: count.id } }), 1);
    const approvalLog = await prisma.activityLog.findMany({ where: { referenceId: count.id } });
    assert.ok(approvalLog.some(log => JSON.stringify(log.newData).includes(commitment.id)));
    const restore = await result(await submitCount(79));
    await result(await review(restore.id), 200);
    await result(await apply(restore.id), 200);
    await result(await cancel.PATCH(patch("cancel"), context(commitment.id)), 200);
    const rollback = await result(await submitCount(42));
    await result(await review(rollback.id), 200);
    const before = await prisma.stockOut.count();
    await prisma.$executeRawUnsafe(`CREATE FUNCTION reject_issue() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN RAISE EXCEPTION 'rollback fixture'; END; $$`);
    await prisma.$executeRawUnsafe(`CREATE TRIGGER reject_issue BEFORE INSERT ON activity_logs
      FOR EACH ROW EXECUTE FUNCTION reject_issue()`);
    assert.equal((await apply(rollback.id)).status, 500);
    assert.equal((await prisma.stockVerification.findUniqueOrThrow({ where: { id: rollback.id } })).status, "REVIEWED");
    assert.equal(await prisma.stockMovement.count({ where: { referenceId: rollback.id } }), 0);
    for (const issue of operations) assert.equal((await issue(1, randomUUID())).status, 500);
    assert.equal(await prisma.stockOut.count(), before);
    assert.equal((await getStockBalance(productId)).currentQuantity, 79);
    const ledger = await prisma.stockMovement.findMany({ where: { productId } });
    assert.equal(ledger.reduce((sum, row) => sum + (row.direction === "IN" ? row.quantity : -row.quantity), 0), 79);
    for (const row of ledger) assert.equal(row.stockBefore + (row.direction === "IN" ? row.quantity : -row.quantity), row.stockAfter);
  } finally {
    await prisma.$disconnect();
  }
});
