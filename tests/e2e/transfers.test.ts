import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { NextRequest } from "next/server";

test("manual transfers affect only Main Warehouse and roll back every write on failure", async () => {
  assert.match(new URL(process.env.DATABASE_URL ?? "").pathname, /^[/]stockflow_transfers_test_[a-f0-9]+$/);
  const { prisma } = await import("@/lib/prisma");
  const { createSession } = await import("@/lib/session");
  const outgoing = await import("@/app/api/v1/stock-out/transfer-out/route");
  const incoming = await import("@/app/api/v1/stock-in/transfer-in/route");
  const reports = await import("@/app/api/v1/reports/transfers/route");
  const opening = await import("@/app/api/v1/stock-in/opening-balance/route");
  const sample = await import("@/app/api/v1/stock-out/sample/route");
  const customer = await import("@/app/api/v1/stock-out/customer/route");
  const cash = await import("@/app/api/v1/stock-out/cash-customer/route");
  const damage = await import("@/app/api/v1/damaged-products/route");
  const approve = await import("@/app/api/v1/adjustments/[id]/approve/route");
  const history = await import("@/app/api/v1/inventory/history/route");
  const dashboard = await import("@/app/api/v1/dashboard/overview/route");
  const stockOutReport = await import("@/app/api/v1/reports/stock-out/route");
  const stockInReport = await import("@/app/api/v1/reports/stock-in/route");

  try {
    const role = await prisma.role.create({ data: {
      name: "Transfer operator",
      permissions: { create: [
        "stock_in.read", "stock_in.create", "stock_out.read", "stock_out.create",
        "reports.read", "damaged_products.read", "damaged_products.create", "inventory.read", "inventory.history", "dashboard.read", "adjustments.approve",
      ].map(key => {
        const [module, action] = key.split(".");
        return { permission: { connectOrCreate: { where: { key }, create: { key, module, action } } } };
      }) },
    } });
    const actor = await prisma.user.create({ data: { username: "operator", roleId: role.id } });
    const blocked = await prisma.user.create({ data: { username: "blocked" } });
    const { token } = await createSession(actor.id);
    const forbidden = (await createSession(blocked.id)).token;
    const req = (path: string, body?: object, session: string | null = token) =>
      new NextRequest("http://localhost/api/v1" + path, {
        method: body ? "POST" : "GET",
        headers: { "Idempotency-Key": randomUUID(), ...(session ? { cookie: "store_session=" + session } : {}), "content-type": "application/json" },
        body: body && JSON.stringify(body),
      });
    const send = (body: object) => outgoing.POST(req("/stock-out/transfer-out", body));
    const receive = (body: object) => incoming.POST(req("/stock-in/transfer-in", body));
    const successful = async (response: Response) => {
      assert.equal(response.status, 201, await response.clone().text());
      return (await response.json()).data;
    };
    const product = await prisma.product.create({ data: {
      name: "Elbow", warehouseInventory: { create: { currentQuantity: 200 } },
    } });
    const productId = product.id;
    const stock = async () => (await prisma.inventory.findUniqueOrThrow({
      where: { productId_warehouseId: { productId, warehouseId: "default-warehouse" } },
    })).currentQuantity;
    const receipt = {
      requestId: randomUUID(), sourceStoreName: "External store never registered",
      senderName: "Sender", driverName: "Driver", driverPhone: "0611234567", vehicleRegistration: "T123",
      items: [{ productId, receivedQuantity: 100, damagedQuantity: 0, missingQuantity: 0 }],
    };
    const dispatch = {
      requestId: randomUUID(), destinationStoreName: "External destination never registered",
      recipientName: "Recipient", recipientPhone: "12345", driverName: "Driver", driverPhone: "12345",
      vehicleRegistration: "TEST 01", items: [{ productId, quantity: 50 }],
    };

    assert.equal(await prisma.warehouseAccess.count({ where: { userId: actor.id } }), 0);
    assert.equal((await incoming.GET(req("/stock-in/transfer-in", undefined, null))).status, 401);
    assert.equal((await outgoing.POST(req("/stock-out/transfer-out", dispatch, forbidden))).status, 403);
    const options = await outgoing.GET(req("/stock-out/transfer-out"));
    assert.deepEqual((await options.json()).data, { products: [{ id: productId, name: "Elbow", unit: product.unit, availableQuantity: 200 }] });
    assert.equal((await send({ ...dispatch, items: [{ productId, quantity: 201 }] })).status, 409);
    assert.equal((await send({ ...dispatch, destinationWarehouseId: "external" })).status, 400);
    assert.equal(await stock(), 200);

    const [first, repeat] = await Promise.all([send(dispatch), send(dispatch)]);
    const out = await successful(first);
    assert.equal((await successful(repeat)).id, out.id);
    assert.match(out.referenceNumber, /^TOUT-\d{8}-[A-F0-9]{8}$/);
    assert.equal(await stock(), 150);
    const posted = await prisma.stockOut.findUniqueOrThrow({ where: { id: out.id } });
    assert.equal(posted.destinationWarehouseId, null);
    assert.equal(posted.destinationStoreName, dispatch.destinationStoreName);
    assert.equal(posted.transferStatus, "DISPATCHED");

    assert.equal((await receive({ ...receipt, items: [{ ...receipt.items[0], expectedQuantity: 101 }] })).status, 400);
    assert.equal((await receive({ ...receipt, items: [...receipt.items, ...receipt.items] })).status, 400);
    const [received, duplicate] = await Promise.all([receive(receipt), receive(receipt)]);
    const ins = await successful(received);
    assert.equal((await successful(duplicate)).id, ins.id);
    assert.match(ins.referenceNumber, /^TIN-\d{8}-[A-F0-9]{8}$/);
    assert.equal(await stock(), 250);
    const receiptRecord = await prisma.stockIn.findUniqueOrThrow({ where: { id: ins.id }, include: { items: true } });
    assert.equal(receiptRecord.items[0].expectedQuantity, null);
    assert.equal(receiptRecord.dispatchedTransferId, null);
    assert.equal(receiptRecord.sourceStoreName, receipt.sourceStoreName);

    const breakdown = { ...receipt, requestId: randomUUID(),
      items: [{ productId, expectedQuantity: 100, receivedQuantity: 95, damagedQuantity: 3, missingQuantity: 2 }] };
    const saved = await successful(await receive(breakdown));
    assert.equal((await successful(await receive(breakdown))).id, saved.id);
    assert.equal(await stock(), 345);
    const damageRecord = await prisma.damagedProduct.findFirstOrThrow({ where: { transferReference: saved.referenceNumber } });
    assert.equal(damageRecord.quantity, 3);
    assert.equal(damageRecord.sourceStoreName, receipt.sourceStoreName);
    assert.equal(damageRecord.warehouseId, "default-warehouse");
    assert.equal(await prisma.damagedProduct.count(), 1);
    assert.equal(await prisma.stockMovement.count(), 3);
    assert.equal(await prisma.inventory.count(), 1);
    assert.equal(await prisma.warehouse.count(), 1);

    await prisma.$executeRawUnsafe(`CREATE FUNCTION fixture_reject_transfer_activity() RETURNS trigger LANGUAGE plpgsql AS $fixture$
      BEGIN
        IF NEW.description LIKE '%Fixture rollback%' THEN RAISE EXCEPTION 'Fixture rollback'; END IF;
        RETURN NEW;
      END;
    $fixture$`);
    await prisma.$executeRawUnsafe(`CREATE TRIGGER fixture_reject_transfer_activity BEFORE INSERT ON "activity_logs"
      FOR EACH ROW EXECUTE FUNCTION fixture_reject_transfer_activity()`);
    const failedIn = { ...breakdown, requestId: randomUUID(), sourceStoreName: "Fixture rollback supplier" };
    const failedOut = { ...dispatch, requestId: randomUUID(), destinationStoreName: "Fixture rollback destination" };
    assert.equal((await receive(failedIn)).status, 500);
    assert.equal((await send(failedOut)).status, 500);
    assert.equal(await stock(), 345);
    assert.equal(await prisma.stockIn.count(), 2);
    assert.equal(await prisma.stockOut.count(), 1);
    assert.equal(await prisma.damagedProduct.count(), 1);
    assert.equal(await prisma.stockMovement.count(), 3);

    const report = await reports.GET(req("/reports/transfers?direction=IN&store=never%20registered&product=elbow&reference=" + saved.referenceNumber));
    assert.equal(report.status, 200);
    const rows = (await report.json()).data;
    assert.equal(rows.length, 1);
    assert.equal(rows[0].good, 95);
    assert.equal(rows[0].damaged, 3);
    assert.equal(rows[0].missing, 2);
    assert.equal(rows[0].totalQuantity, 100);
    assert.equal((await stockInReport.GET(req("/reports/stock-in"))).status, 200);
    assert.equal((await stockOutReport.GET(req("/reports/stock-out"))).status, 200);
    assert.equal((await dashboard.GET(req("/dashboard/overview"))).status, 200);
    assert.equal((await history.GET(req("/inventory/history"))).status, 200);
    const regular = await prisma.product.create({ data: { name: "Regular fixture" } });
    const regularItem = { productId: regular.id, quantity: 12 };
    await successful(await opening.POST(req("/stock-in/opening-balance", regularItem)));
    await successful(await sample.POST(req("/stock-out/sample", {
      ...regularItem, quantity: 1, sampleTakenBy: "Operator", sampleGivenTo: "Customer", samplePurpose: "Fixture",
    })));
    const salesId = (await prisma.sales.create({ data: { name: "Fixture sales" } })).id;
    await successful(await cash.POST(req("/stock-out/cash-customer", { ...regularItem, quantity: 1, salesId, cashCustomerName: "Cash buyer" })));
    const buyer = await prisma.customer.create({ data: { fullName: "Registered buyer", phone: "0712345678" } });
    await successful(await customer.POST(req("/stock-out/customer", { ...regularItem, quantity: 1, salesId, customerId: buyer.id })));
    await successful(await damage.POST(req("/damaged-products", { ...regularItem, quantity: 1, reason: "Broken" })));
    const adjustment = await prisma.adjustment.create({ data: {
      referenceNumber: "TEST-ADJUSTMENT", direction: "INCREASE", reason: "Fixture", createdById: actor.id,
      items: { create: { productId: regular.id, quantity: 2 } },
    } });
    const adjustmentResult = await approve.PATCH(new NextRequest("http://localhost/api/v1/adjustments/" + adjustment.id + "/approve", {
      method: "PATCH", headers: { cookie: "store_session=" + token },
    }), { params: Promise.resolve({ id: adjustment.id }) });
    assert.equal(adjustmentResult.status, 200, await adjustmentResult.clone().text());
    assert.equal((await prisma.inventory.findUniqueOrThrow({ where: { defaultProductId: regular.id } })).currentQuantity, 10);

    await successful(await receive({ ...receipt, requestId: randomUUID(),
      items: [{ productId, receivedQuantity: 0, damagedQuantity: 1, missingQuantity: 1 }] }));
    assert.equal(await stock(), 345);
    assert.equal(await prisma.damagedProduct.count({ where: { sourceStoreName: receipt.sourceStoreName } }), 2);
  } finally {
    await prisma.$disconnect();
  }
});
