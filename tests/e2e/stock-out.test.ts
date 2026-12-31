import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { NextRequest } from "next/server";

// These requests have no session cookie, so the auth guard returns before querying Prisma.
process.env.DATABASE_URL ??= "postgresql://fixture:fixture@127.0.0.1:1/unused";
const bonusTestUrl = process.env.BONUS_TEST_DATABASE_URL;
if (bonusTestUrl) {
  const url = new URL(bonusTestUrl);
  assert.equal(url.hostname, "127.0.0.1");
  assert.match(url.pathname, /^\/stockflow_bonus_(test|rehearsal)$/);
  process.env.DATABASE_URL = bonusTestUrl;
}

test("each issuing route requires an authenticated session", async () => {
  const routes = await Promise.all([
    import("@/app/api/v1/stock-out/customer/route"),
    import("@/app/api/v1/stock-out/cash-customer/route"),
    import("@/app/api/v1/stock-out/sample/route"),
    import("@/app/api/v1/stock-out/transfer-out/route"),
  ]);
  for (const { POST } of routes) {
    const response = await POST(new NextRequest("http://localhost/api/v1/stock-out", { method: "POST" }));
    assert.equal(response?.status, 401);
  }
});

test("bonus quantities are calculated per product and validated", async () => {
  const { customerStockItems, issueCustomerItems } = await import("@/services/customer-stock-items");
  const parsed = customerStockItems.parse([
    { productId: "a", quantity: 100, bonusQuantity: 5, bonusReason: "New Year" },
    { productId: "b", quantity: 50, bonusQuantity: 3, bonusReason: "New Year" },
    { productId: "c", quantity: 20 },
  ]);
  assert.deepEqual(parsed.map(i => [i.quantity, i.bonusQuantity]), [[105, 5], [53, 3], [20, 0]]);
  assert.equal(parsed[2].bonusReason, null);
  for (const line of [
    { quantity: 100, bonusQuantity: 5 },
    { quantity: 100, bonusQuantity: -1, bonusReason: "New Year" },
    { quantity: 100, bonusQuantity: 1.5, bonusReason: "New Year" },
    { quantity: 2147483647, bonusQuantity: 1, bonusReason: "New Year" },
  ]) assert.equal(customerStockItems.safeParse([{ productId: "a", ...line }]).success, false);
  const stock = new Map([["a", 500], ["b", 200], ["c", 20]]);
  const tx = {
    inventory: {
      findUnique: async ({where}: any) => ({currentQuantity: stock.get(where.productId_warehouseId.productId)}),
      updateManyAndReturn: async ({where, data}: any) => {
        const next = stock.get(where.productId)! - data.currentQuantity.decrement;
        stock.set(where.productId, next);
        return [{currentQuantity: next}];
      },
    },
    reservationItem: { aggregate: async () => ({_sum: {quantity: 0}}) },
  } as unknown as Parameters<typeof issueCustomerItems>[0];
  const moves = await issueCustomerItems(tx, parsed);
  assert.deepEqual(moves.map(i => i.quantity), [105, 53, 20]);
  assert.deepEqual([...stock.values()], [395, 147, 0]);
  await assert.rejects(issueCustomerItems(tx, customerStockItems.parse([{productId:"c", quantity:1, bonusQuantity:1, bonusReason:"New Year"}])), /Insufficient/);
});

test("customer, cash and gift issues preserve stock, bonus and retry behavior in PostgreSQL", { skip: !bonusTestUrl }, async t => {
  const { prisma } = await import("@/lib/prisma");
  const { createSession } = await import("@/lib/session");
  const credit = await import("@/app/api/v1/stock-out/customer/route");
  const cash = await import("@/app/api/v1/stock-out/cash-customer/route");
  const gift = await import("@/app/api/v1/stock-out/sample/route");
  const reports = await import("@/app/api/v1/reports/stock-out/route");
  const edit = await import("@/app/api/v1/stock-out/[id]/edit/route");
  t.after(() => prisma.$disconnect());

  const role = await prisma.role.findUniqueOrThrow({ where: { name: "Super Admin" } });
  const user = await prisma.user.create({ data: { roleId: role.id } });
  const { token } = await createSession(user.id);
  const customer = await prisma.customer.create({ data: { fullName: "Bonus test " + randomUUID(), phone: randomUUID() } });
  const sales = await prisma.sales.create({ data: { name: "Bonus test " + randomUUID() } });
  const driver = await prisma.deliveryStaff.create({ data: { fullName: "Bonus test driver", phone: "0100" } });
  const a = await prisma.product.create({ data: { name: "Bonus test " + randomUUID() } });
  const b = await prisma.product.create({ data: { name: "Bonus test " + randomUUID() } });
  for (const [productId, currentQuantity] of [[a.id, 500], [b.id, 200]] as const) {
    await prisma.inventory.create({ data: { productId, defaultProductId: productId, currentQuantity } });
  }
  const balance = async (productId: string) => (await prisma.inventory.findUniqueOrThrow({
    where: { productId_warehouseId: { productId, warehouseId: "default-warehouse" } },
  })).currentQuantity;
  const request = (path: string, body?: object, key = randomUUID()) => new NextRequest("http://localhost/api/v1/" + path, {
    method: body ? "POST" : "GET", headers: { cookie: "store_session=" + token, "Idempotency-Key": key },
    body: body && JSON.stringify(body),
  });
  const order = { customerId: customer.id, salesId: sales.id };
  const normal = await credit.POST(request("stock-out/customer", { ...order, productId: a.id, quantity: 100 }));
  assert.equal(normal?.status, 201);
  const normalData = (await normal!.json()).data;
  assert.equal(normalData.items[0].bonusQuantity, 0);
  assert.equal(await balance(a.id), 400);

  const body = { ...order, items: [
    { productId: a.id, quantity: 100, bonusQuantity: 5, bonusReason: "New Year" },
    { productId: b.id, quantity: 50, bonusQuantity: 3, bonusReason: "New Year" },
  ] };
  const key = randomUUID();
  const issued = await credit.POST(request("stock-out/customer", body, key));
  assert.equal(issued?.status, 201);
  const record = (await issued!.json()).data;
  const lines = await prisma.stockOutItem.findMany({ where: { stockOutId: record.id } });
  assert.deepEqual(lines.map(i => [i.productId, i.quantity, i.bonusQuantity, i.bonusReason]).sort(),
    [[a.id, 105, 5, "New Year"], [b.id, 53, 3, "New Year"]].sort());
  const moves = await prisma.stockMovement.findMany({ where: { referenceId: record.id } });
  assert.deepEqual(moves.map(m => m.quantity).sort((x, y) => x - y), [53, 105]);
  assert.deepEqual([await balance(a.id), await balance(b.id)], [295, 147]);

  const retry = await credit.POST(request("stock-out/customer", body, key));
  assert.equal(retry?.status, 200);
  assert.equal((await retry!.json()).data.id, record.id);
  assert.deepEqual([await balance(a.id), await balance(b.id)], [295, 147]);

  const shortage = await credit.POST(request("stock-out/customer", { ...order, items: [
    { productId: a.id, quantity: 10 }, { productId: b.id, quantity: 147, bonusQuantity: 1, bonusReason: "New Year" },
  ] }));
  assert.equal(shortage?.status, 400);
  assert.deepEqual([await balance(a.id), await balance(b.id)], [295, 147]);

  const cashIssue = await cash.POST(request("stock-out/cash-customer", {
    salesId: sales.id, productId: b.id, quantity: 20, bonusQuantity: 2, bonusReason: "New Year",
    cashCustomerName: customer.fullName, deliveryStaffId: driver.id, invoiceNumber: randomUUID(),
  }));
  assert.equal(cashIssue?.status, 201);
  const cashData = (await cashIssue!.json()).data;
  assert.equal(cashData.items[0].quantity, 22);
  assert.equal(cashData.items[0].bonusQuantity, 2);
  assert.ok(await prisma.delivery.findUnique({ where: { stockOutId: cashData.id } }));
  assert.equal(await balance(b.id), 125);

  const giftIssue = await gift.POST(request("stock-out/sample", {
    productId: b.id, quantity: 5, sampleTakenBy: "Test staff", sampleGivenTo: "Test receiver", samplePurpose: "Gift",
  }));
  assert.equal(giftIssue?.status, 201);
  assert.equal((await giftIssue!.json()).data.items[0].bonusQuantity, 0);
  assert.equal(await balance(b.id), 120);

  const report = await reports.GET(request("reports/stock-out?bonusOnly=true"));
  assert.equal(report?.status, 200);
  const reportRows = (await report!.json()).data as { id: string }[];
  assert.ok(reportRows.some(row => row.id === record.id));
  assert.ok(reportRows.some(row => row.id === cashData.id));
  assert.ok(!reportRows.some(row => row.id === normalData.id));

  const correction = {
    updatedAt: record.updatedAt, customerId: customer.id, reason: "Two bonus units remained in warehouse",
    items: lines.map(i => ({ id: i.id, productId: i.productId,
      quantity: i.productId === a.id ? 103 : i.quantity,
      bonusQuantity: i.productId === a.id ? 3 : i.bonusQuantity, bonusReason: i.bonusReason })),
  };
  const context = { params: Promise.resolve({ id: record.id }) };
  assert.equal((await edit.POST(request("stock-out/" + record.id + "/edit", correction), context))?.status, 409);
  assert.equal(await balance(a.id), 295);
  const corrected = await edit.POST(request("stock-out/" + record.id + "/edit", { ...correction, stockReturnConfirmed: true }), context);
  assert.equal(corrected?.status, 200);
  assert.equal(await balance(a.id), 297);
  const changed = await prisma.stockOutItem.findUniqueOrThrow({ where: { stockOutId_productId: { stockOutId: record.id, productId: a.id } } });
  assert.deepEqual([changed.quantity, changed.bonusQuantity], [103, 3]);
});
