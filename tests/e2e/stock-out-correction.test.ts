import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { NextRequest } from "next/server";

test("completed customer issue correction on isolated PostgreSQL", async () => {
  const url = new URL(process.env.DATABASE_URL ?? "");
  assert.equal(url.hostname, "127.0.0.1");
  assert.match(url.pathname, /^\/stockflow_correction_test_[a-f0-9]+$/);
  const { prisma } = await import("@/lib/prisma");
  const { createSession } = await import("@/lib/session");
  assert.equal(url.port, "56179");
  assert.equal(url.username, "stockflow_test");
  const { getStockBalance } = await import("@/services/stock-calculation.service");
  const opening = await import("@/app/api/v1/stock-in/opening-balance/route");
  const customer = await import("@/app/api/v1/stock-out/customer/route");
  const list = await import("@/app/api/v1/stock-out/route");
  const reserve = await import("@/app/api/v1/reservations/route");
  const cancel = await import("@/app/api/v1/reservations/[id]/cancel/route");
  try {
    const role = await prisma.role.create({ data: { name: "Super Admin", isSystem: true } });
    const actor = await prisma.user.create({ data: { username: "fixture", roleId: role.id } });
    const { token } = await createSession(actor.id);
    const buyer = await prisma.customer.create({ data: { fullName: "Buyer", phone: "0700000000" } });
    const customerId = buyer.id;
    const req = (path: string, body?: object, key: string = randomUUID(), method = body ? "POST" : "GET") =>
      new NextRequest("http://localhost/api/v1/" + path, { method,
        headers: { cookie: "store_session=" + token, "Idempotency-Key": key, "Content-Type": "application/json" },
        body: body && JSON.stringify(body) });
    const context = (id: string) => ({ params: Promise.resolve({ id }) });
    const result = async (response: Response, status = 201) => {
      assert.equal(response.status, status, await response.clone().text());
      return (await response.json()).data;
    };
    const correction = await import("@/app/api/v1/stock-out/[id]/corrections/route");
    const detail = await import("@/app/api/v1/stock-out/[id]/route");
    const history = await import("@/app/api/v1/customers/[id]/history/route");
    const { getDailyStockMovementReport, parseDailyStockPeriod } = await import("@/lib/daily-stock-movement-report");
    const riceId = (await prisma.product.create({ data: { name: "Rice" } })).id;
    const pastaId = (await prisma.product.create({ data: { name: "Pasta" } })).id;
    for (const productId of [riceId, pastaId]) {
      await result(await opening.POST(req("stock-in/opening-balance", { productId, quantity: 100, date: "2026-01-01" })));
    }
    const originalKey = randomUUID();
    const originalBody = { productId: riceId, quantity: 25, date: "2026-01-02", customerId };
    const issue = await result(await customer.POST(req("stock-out/customer", originalBody, originalKey)));
    const id = issue.id;
    const header = await prisma.stockOut.findUniqueOrThrow({ where: { id } });
    const original = await prisma.stockMovement.findFirstOrThrow({ where: { referenceId: id } });
    const payload = { reference: issue.referenceNumber, customerId, itemId: issue.items[0].id,
      originalMovementId: original.id, riceId, pastaId, date: issue.date, quantity: 25,
      reason: "Customer received Pasta only. Rice was entered in error." };
    const send = (key: string, changes = {}) =>
      correction.POST(req("stock-out/" + id + "/corrections", { ...payload, ...changes }, key), context(id));
    const key = randomUUID();
    delete process.env.STOCK_OUT_CORRECTION_APPROVED_ID;
    assert.equal((await send(key)).status, 403);
    process.env.STOCK_OUT_CORRECTION_APPROVED_ID = id;
    const limited = await prisma.role.create({ data: { name: "Reader" } });
    const user = await prisma.user.create({ data: { username: "reader", roleId: limited.id } });
    const forbidden = req("correction", payload);
    forbidden.cookies.set("store_session", (await createSession(user.id)).token);
    assert.equal((await correction.POST(forbidden, context(id))).status, 403);
    assert.equal((await send(key, { reference: "wrong" })).status, 409);
    assert.equal((await send(key, { quantity: 24 })).status, 400);
    const hold = await result(await reserve.POST(req("reservations", {
      customerId, items: [{ productId: pastaId, quantity: 76 }],
    })));
    assert.equal((await send(key)).status, 409);
    assert.equal((await getStockBalance(pastaId)).availableQuantity, 24);
    await result(await cancel.PATCH(req("cancel", {}, randomUUID(), "PATCH"), context(hold.id)), 200);
    const active = await result(await reserve.POST(req("reservations", {
      customerId, items: [{ productId: pastaId, quantity: 75 }],
    })));
    const before = await prisma.activityLog.count();
    await prisma.$executeRawUnsafe(`CREATE FUNCTION fail_correction() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN RAISE EXCEPTION 'forced final insert failure'; END; $$`);
    await prisma.$executeRawUnsafe(`CREATE TRIGGER fail_correction BEFORE INSERT ON stock_out_corrections
      FOR EACH ROW EXECUTE FUNCTION fail_correction()`);
    assert.equal((await send(key)).status, 500);
    assert.equal((await getStockBalance(riceId)).currentQuantity, 75);
    assert.equal((await getStockBalance(pastaId)).currentQuantity, 100);
    assert.equal(await prisma.activityLog.count(), before);
    assert.equal(await prisma.stockOutCorrection.count(), 0);
    assert.equal(await prisma.stockMovement.count(), 3);
    assert.equal((await prisma.stockOutItem.findUniqueOrThrow({ where: { id: payload.itemId } })).productId, riceId);
    await prisma.$executeRawUnsafe("ALTER TABLE stock_out_corrections DISABLE TRIGGER fail_correction");
    const keys = [key, key, randomUUID()];
    const attempts = await Promise.all(keys.map(k => send(k)));
    assert.equal(attempts.filter(r => r.status === 201).length, 1);
    assert.ok(attempts.every(r => [200, 201, 409].includes(r.status)));
    const winner = keys[attempts.findIndex(r => r.status === 201)];
    const replay = await result(await send(winner), 200);
    assert.equal(replay.replay, true);
    assert.equal((await send(winner, { reason: "different" })).status, 409);
    assert.equal((await send(randomUUID())).status, 409);
    assert.equal(await prisma.stockOutCorrection.count(), 1);
    const saved = await prisma.stockOutCorrection.findUniqueOrThrow({ where: { id: replay.correctionId },
      include: { original: true, reversal: true, replacement: true, audit: true } });
    assert.deepEqual(saved.original, original);
    assert.equal(saved.audit.userId, actor.id);
    assert.equal(saved.audit.referenceId, id);
    assert.ok(JSON.stringify(saved.audit.oldData).includes(riceId));
    assert.ok(JSON.stringify(saved.audit.newData).includes(pastaId));
    assert.equal(saved.reason, payload.reason);
    assert.equal(saved.reversal.stockAfter, 100);
    assert.equal(saved.replacement.stockAfter, 75);
    assert.deepEqual(await prisma.stockOut.findUnique({ where: { id } }), header);
    assert.equal((await getStockBalance(pastaId)).availableQuantity, 0);
    assert.equal((await prisma.reservation.findUniqueOrThrow({ where: { id: active.id } })).status, "ACTIVE");
    const corrected = await result(await detail.GET(req("stock-out/" + id), context(id)), 200);
    assert.equal(corrected.items[0].product.name, "Pasta");
    assert.equal(corrected.items[0].itemCorrection.id, saved.id);
    assert.equal((await result(await list.GET(req("stock-out?search=Pasta")), 200))[0].id, id);
    const customerHistory = await result(await history.GET(req("customers/" + customerId + "/history?type=STOCK_OUT"), context(customerId)), 200);
    assert.equal(customerHistory.history[0].items[0].productName, "Pasta");
    assert.equal(customerHistory.history[0].totalQuantity, 25);
    assert.equal(customerHistory.history[0].status, "COMPLETED");
    assert.equal((await result(await customer.POST(req("stock-out/customer", originalBody, originalKey)), 200)).id, id);
    const inventoryHistory = await import("@/app/api/v1/inventory/history/route");
    const productHistory = await import("@/app/api/v1/products/[id]/history/route");
    const entries = await result(await inventoryHistory.GET(req("inventory/history")), 200);
    for (const movementId of [original.id, saved.reversalId, saved.replacementId]) {
      assert.equal(entries.find((row: { id: string }) => row.id === movementId).displayReference, issue.referenceNumber);
    }
    const riceHistory = await result(await productHistory.GET(req("products/" + riceId + "/history"), context(riceId)), 200);
    assert.equal(riceHistory.summary.totalOut, 0);
    assert.equal(riceHistory.summary.totalIn, 100);
    assert.match(riceHistory.history.find((row: { id: string }) => row.id === original.id).displayNote, /reversed/);
    const currentReport = await getDailyStockMovementReport(parseDailyStockPeriod(new URLSearchParams())!);
    for (const row of currentReport) {
      assert.equal(row.days[0].received, 0);
      assert.equal(row.days[0].stockOut, 0);
    }
    const report = await getDailyStockMovementReport(parseDailyStockPeriod(new URLSearchParams("startDate=2026-01-02"))!);
    for (const productId of [riceId, pastaId]) {
      const rows = await prisma.stockMovement.findMany({ where: { productId } });
      const balance = (await getStockBalance(productId)).currentQuantity;
      assert.equal(balance, productId === riceId ? 100 : 75);
      assert.equal(rows.reduce((n, row) => n + (row.direction === "IN" ? row.quantity : -row.quantity), 0), balance);
      const day = report.find(row => row.id === productId)!.days[0];
      assert.equal(day.stockOut, productId === riceId ? 0 : 25);
      assert.equal(day.received, 0);
      assert.equal(day.closingBalance, balance);
    }
  } finally {
    delete process.env.STOCK_OUT_CORRECTION_APPROVED_ID;
    await prisma.$disconnect();
  }
});
