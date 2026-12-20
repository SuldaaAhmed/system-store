import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { NextRequest } from "next/server";

const linked = process.env.TEST_RESERVATION_LINK === "1";
test(linked ? "reject reservation-linked SOUT-00024" : "correct SOUT-00024 on isolated PostgreSQL", async () => {
  const url = new URL(process.env.DATABASE_URL ?? "");
  assert.equal(url.hostname, "127.0.0.1");
  assert.match(url.pathname, /^\/stockflow_correction_test_[a-f0-9]+$/);
  const { prisma } = await import("@/lib/prisma");
  const { createSession } = await import("@/lib/session");
  assert.equal(url.port, "56179");
  assert.equal(url.username, "stockflow_test");
  const { getStockBalance } = await import("@/services/stock-calculation.service");
  const list = await import("@/app/api/v1/stock-out/route");
  try {
    const role = await prisma.role.create({ data: { name: "Super Admin", isSystem: true } });
    const actor = await prisma.user.create({ data: { username: "fixture", roleId: role.id } });
    const { token } = await createSession(actor.id);
    const buyer = await prisma.customer.create({ data: { id: "cmxlnaxt3000ddovclfw9gn6t", fullName: "Buyer", phone: "0700000000" } });
    const customerId = buyer.id;
    const req = (path: string) => new NextRequest("http://localhost/api/v1/" + path, {
      headers: { cookie: "store_session=" + token },
    });
    const context = (id: string) => ({ params: Promise.resolve({ id }) });
    const result = async (response: Response, status = 201) => {
      assert.equal(response.status, status, await response.clone().text());
      return (await response.json()).data;
    };
    const correction = await import("@/app/api/v1/stock-out/[id]/corrections/incident");
    const detail = await import("@/app/api/v1/stock-out/[id]/route");
    const history = await import("@/app/api/v1/customers/[id]/history/route");
    const { getDailyStockMovementReport, parseDailyStockPeriod } = await import("@/lib/daily-stock-movement-report");
    const id = "cmxlrkg290007o4vc9tkqbc68";
    const shabeelId = "cmxgo1otz005iawvcl29y312f";
    const telloId = "cmxgo03jb005cawvc3tqndnrw";
    const payload = {
      reference: "SOUT-00024", customerId, itemId: "cmxlrkhg40008o4vc4vov7lc5",
      originalMovementId: "cmxlrknfa000ao4vceeg4hr7r", originalProductId: shabeelId, replacementProductId: telloId,
      date: "2026-12-13T11:31:50.584Z", quantity: 25, reason: "Customer received 25 boxes of Tello.",
    };
    for (const product of [{ id: shabeelId, name: "Shabeel 25kg", unit: "bag" }, { id: telloId, name: "Tello", unit: "box" }]) {
      await prisma.product.create({ data: { ...product, warehouseInventory: {
        create: { currentQuantity: product.id === shabeelId ? 75 : 100 },
      } } });
      const receipt = await prisma.stockIn.create({ data: {
        referenceNumber: "Fixture-" + product.id, type: "OPENING_BALANCE",
        receivedById: actor.id, date: new Date("2026-12-12"),
      } });
      await prisma.stockMovement.create({ data: {
        productId: product.id, referenceId: receipt.id, referenceType: "STOCK_IN", movementType: "STOCK_IN",
        quantity: 100, direction: "IN", stockBefore: 0, stockAfter: 100, performedById: actor.id,
      } });
    }
    const header = await prisma.stockOut.create({ data: {
      id, referenceNumber: payload.reference, type: "CUSTOMER", customerId, recordedById: actor.id,
      date: new Date(payload.date), status: "COMPLETED",
    } });
    const line = await prisma.stockOutItem.create({ data: {
      id: payload.itemId, stockOutId: id, productId: shabeelId, quantity: 25, note: "Keep this note",
    } });
    const original = await prisma.stockMovement.create({ data: {
      id: payload.originalMovementId, productId: shabeelId, referenceId: id, referenceType: "STOCK_OUT",
      movementType: "STOCK_OUT", quantity: 25, direction: "OUT", stockBefore: 100, stockAfter: 75,
      performedById: actor.id, performedAt: header.date, warehouseId: "default-warehouse",
    } });
    const key = randomUUID();
    const send = (requestKey: string, changes = {}) =>
      correction.correctIncident(actor.id, id, requestKey, { ...payload, ...changes });
    const unchanged = async () => {
      assert.equal((await getStockBalance(shabeelId)).currentQuantity, 75);
      assert.equal((await getStockBalance(telloId)).currentQuantity, 100);
      assert.equal(await prisma.stockOutCorrection.count(), 0);
      assert.equal(await prisma.stockMovement.count(), 3);
      assert.deepEqual(await prisma.stockOutItem.findUnique({ where: { id: line.id } }), line);
    };
    const limited = await prisma.role.create({ data: { name: "Reader" } });
    const user = await prisma.user.create({ data: { username: "reader", roleId: limited.id } });
    const forbidden = req("correction");
    forbidden.cookies.set("store_session", (await createSession(user.id)).token);
    const { requirePermission } = await import("@/lib/permission-guard");
    assert.equal((await requirePermission(forbidden, "stock_out.update", { superAdminOnly: true })).response?.status, 403);
    assert.equal((await send("bad-key")).status, 400);
    assert.equal((await correction.correctIncident(actor.id, "another", key, payload)).status, 409);
    for (const field of ["reference", "customerId", "itemId", "originalMovementId", "originalProductId", "replacementProductId"]) {
      assert.equal((await send(key, { [field]: "wrong" })).status, 409, field);
    }
    assert.equal((await send(key, { quantity: 24 })).status, 409);
    assert.equal((await send(key, { date: "2026-12-13T11:31:50.585Z" })).status, 409);
    await unchanged();
    const active = await prisma.reservation.create({ data: {
      referenceNumber: "RES-00001", customerId, createdById: actor.id,
      items: { create: { productId: telloId, quantity: 76 } },
    }, include: { items: true } });
    const before = await prisma.activityLog.count();
    assert.equal((await getStockBalance(telloId)).availableQuantity, 24);
    assert.equal((await send(key)).status, 409);
    await unchanged();
    assert.equal(await prisma.activityLog.count(), before);
    await prisma.reservationItem.update({ where: { id: active.items[0].id }, data: { quantity: 75 } });
    // Check persisted values even when every supplied identifier is correct.
    await prisma.product.update({ where: { id: telloId }, data: { unit: "bag" } });
    assert.equal((await send(key)).status, 409);
    await prisma.product.update({ where: { id: telloId }, data: { unit: "box", status: "INACTIVE" } });
    assert.equal((await send(key)).status, 409);
    await prisma.product.update({ where: { id: telloId }, data: { status: "ACTIVE" } });
    await prisma.product.update({ where: { id: shabeelId }, data: { unit: "box" } });
    assert.equal((await send(key)).status, 409);
    await prisma.product.update({ where: { id: shabeelId }, data: { unit: "bag" } });
    await prisma.stockOut.update({ where: { id }, data: { note: "Completed from reservation RES-00001" } });
    assert.equal((await send(key)).status, 409);
    await prisma.stockOut.update({ where: { id }, data: { note: header.note, updatedAt: header.updatedAt } });
    await unchanged();
    // A missing performer forces a foreign key failure after both balance writes.
    assert.equal((await correction.correctIncident("missing-user", id, key, payload)).status, 500);
    await unchanged();
    assert.equal(await prisma.activityLog.count(), before);
    if (linked) {
      await prisma.activityLog.create({ data: {
        userId: actor.id, action: "UPDATE", module: "RESERVATION", referenceType: "RESERVATION",
        referenceId: active.id, description: "Fixture link", newData: { stockOutId: id },
      } });
      assert.equal((await send(key)).status, 409);
      await unchanged();
      return;
    }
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
    assert.equal(saved.requestId, winner);
    assert.match(saved.requestHash, /^[a-f0-9]{64}$/);
    assert.deepEqual(saved.snapshot, saved.audit.oldData);
    assert.equal(await prisma.activityLog.count(), before + 1);
    assert.deepEqual(await prisma.stockOutItem.findUnique({ where: { id: line.id } }), { ...line, productId: telloId });
    assert.equal(await prisma.stockOut.count(), 1);
    assert.equal(await prisma.stockIn.count(), 2);
    assert.equal(await prisma.stockMovement.count(), 5);
    for (const movement of [saved.reversal, saved.replacement]) {
      assert.equal(movement.referenceId, saved.id);
      assert.equal(movement.referenceType, "STOCK_OUT_CORRECTION");
      assert.equal(movement.warehouseId, "default-warehouse");
      assert.equal(movement.quantity, 25);
    }
    assert.deepEqual([saved.reversal.productId, saved.reversal.movementType, saved.reversal.direction, saved.reversal.stockBefore],
      [shabeelId, "ADJUSTMENT_IN", "IN", 75]);
    assert.deepEqual([saved.replacement.productId, saved.replacement.movementType, saved.replacement.direction, saved.replacement.stockBefore],
      [telloId, "STOCK_OUT", "OUT", 100]);
    assert.equal((saved.audit.oldData as { unit: string }).unit, "bag");
    assert.equal((saved.audit.newData as { unit: string }).unit, "box");
    const audit = saved.audit.newData as Record<string, unknown>;
    for (const [field, value] of Object.entries({
      correctionId: saved.id, originalMovementId: original.id, reversalId: saved.reversalId,
      movementId: saved.replacementId, reason: payload.reason, productId: telloId, name: "Tello",
      quantity: 25, shabeelBefore: 75, shabeelAfter: 100, telloBefore: 100, telloAfter: 75,
    })) assert.equal(audit[field], value, field);
    assert.equal(saved.audit.userId, actor.id);
    assert.equal(saved.audit.referenceId, id);
    assert.ok(JSON.stringify(saved.audit.oldData).includes(shabeelId));
    assert.ok(JSON.stringify(saved.audit.newData).includes(telloId));
    assert.equal(saved.reason, payload.reason);
    assert.equal(saved.reversal.stockAfter, 100);
    assert.equal(saved.replacement.stockAfter, 75);
    assert.deepEqual(await prisma.stockOut.findUnique({ where: { id } }), header);
    assert.equal((await getStockBalance(telloId)).availableQuantity, 0);
    assert.equal((await prisma.reservation.findUniqueOrThrow({ where: { id: active.id } })).status, "ACTIVE");
    const corrected = await result(await detail.GET(req("stock-out/" + id), context(id)), 200);
    assert.equal(corrected.items[0].product.name, "Tello");
    assert.equal(corrected.items[0].itemCorrection.id, saved.id);
    assert.equal((await result(await list.GET(req("stock-out?search=Tello")), 200))[0].id, id);
    const customerHistory = await result(await history.GET(req("customers/" + customerId + "/history?type=STOCK_OUT"), context(customerId)), 200);
    assert.equal(customerHistory.history[0].items[0].productName, "Tello");
    assert.equal(customerHistory.history[0].totalQuantity, 25);
    assert.equal(customerHistory.history[0].status, "COMPLETED");
    const inventoryHistory = await import("@/app/api/v1/inventory/history/route");
    const productHistory = await import("@/app/api/v1/products/[id]/history/route");
    const entries = await result(await inventoryHistory.GET(req("inventory/history")), 200);
    for (const movementId of [original.id, saved.reversalId, saved.replacementId]) {
      assert.equal(entries.find((row: { id: string }) => row.id === movementId).displayReference, header.referenceNumber);
    }
    const shabeelHistory = await result(await productHistory.GET(req("products/" + shabeelId + "/history"), context(shabeelId)), 200);
    assert.equal(shabeelHistory.summary.totalOut, 0);
    assert.equal(shabeelHistory.summary.totalIn, 100);
    assert.match(shabeelHistory.history.find((row: { id: string }) => row.id === original.id).displayNote, /reversed/);
    const report = await getDailyStockMovementReport(parseDailyStockPeriod(new URLSearchParams("startDate=2026-12-13"))!);
    for (const productId of [shabeelId, telloId]) {
      const rows = await prisma.stockMovement.findMany({ where: { productId } });
      const balance = (await getStockBalance(productId)).currentQuantity;
      assert.equal(balance, productId === shabeelId ? 100 : 75);
      assert.equal(rows.reduce((n, row) => n + (row.direction === "IN" ? row.quantity : -row.quantity), 0), balance);
      const day = report.find(row => row.id === productId)!.days[0];
      assert.equal(day.stockOut, productId === shabeelId ? 0 : 25);
      assert.equal(day.received, 0);
      assert.equal(day.closingBalance, balance);
    }
  } finally {
    await prisma.$disconnect();
  }
});
