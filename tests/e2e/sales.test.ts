import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { NextRequest } from "next/server";

const testUrl = process.env.SALES_TEST_DATABASE_URL;

test("Sales registration, stock issue, Nairobi report and inactive history", { skip: !testUrl }, async () => {
  // Run only on a disposable loopback database with migrations applied.
  assert.equal(new URL(testUrl!).hostname, "127.0.0.1");
  process.env.DATABASE_URL = testUrl;
  const { prisma } = await import("@/lib/prisma");
  const { createSession } = await import("@/lib/session");
  const sales = await import("@/app/api/v1/sales/route");
  const report = await import("@/app/api/v1/reports/sales/route");
  const cash = await import("@/app/api/v1/stock-out/cash-customer/route");
  const credit = await import("@/app/api/v1/stock-out/customer/route");
  const role = await prisma.role.upsert({
    where: { name: "Super Admin" }, update: {}, create: { name: "Super Admin", isSystem: true },
  });
  const user = await prisma.user.create({ data: { roleId: role.id } });
  const { token } = await createSession(user.id);
  const request = (path: string, body?: object, method = body ? "POST" : "GET") =>
    new NextRequest("http://localhost/api/v1/" + path, {
      method, headers: { cookie: "store_session=" + token, "Idempotency-Key": randomUUID() },
      body: body && JSON.stringify(body),
    });
  assert.equal((await sales.GET(new NextRequest("http://localhost/sales")))?.status, 401);
  const denied = await createSession((await prisma.user.create({ data: {} })).id);
  const restricted = request("sales");
  restricted.cookies.set("store_session", denied.token);
  assert.equal((await sales.GET(restricted))?.status, 403);
  const member = { name: "Test Sales", phone: "", note: "", isActive: true };
  const added = await sales.POST(request("sales", member));
  assert.equal(added?.status, 201);
  const id = (await added!.json()).data.id;
  const options = async () => (await (await sales.GET(request("sales?options=true")))!.json()).data as { id: string }[];
  assert.ok((await options()).some(m => m.id === id));
  const product = await prisma.product.create({ data: { name: randomUUID() } });
  const customer = await prisma.customer.create({ data: { fullName: "Test buyer", phone: randomUUID() } });
  const inventory = await prisma.inventory.create({ data: { productId: product.id, defaultProductId: product.id, currentQuantity: 20 } });
  const body = { productId: product.id, quantity: 3, date: "2026-12-25T21:00:00Z" };
  assert.equal((await cash.POST(request("stock-out/cash-customer", body)))?.status, 400);
  const invoiceNumber = "000-" + randomUUID();
  const invalid = await cash.POST(request("stock-out/cash-customer", { ...body, salesId: id, invoiceNumber: "x".repeat(61) }));
  assert.equal(invalid?.status, 400);
  const issue = () => cash.POST(request("stock-out/cash-customer", { ...body, salesId: id, invoiceNumber: " " + invoiceNumber + " " }));
  assert.equal((await issue())?.status, 201);
  const second = await prisma.product.create({ data: { name: randomUUID() } });
  const other = await prisma.inventory.create({ data: { productId: second.id, defaultProductId: second.id, currentQuantity: 5 } });
  const firstLine = { productId: product.id, quantity: 3 };
  const order = { date: "2026-12-26T20:59:59Z", salesId: id, invoiceNumber, customerId: customer.id };
  const submit = (items: typeof firstLine[]) => credit.POST(request("stock-out/customer", { ...order, items }));
  assert.equal((await submit([]))?.status, 400);
  assert.equal((await submit([firstLine, firstLine]))?.status, 400);
  assert.equal((await submit([firstLine, { productId: second.id, quantity: 6 }]))?.status, 400);
  assert.equal((await prisma.inventory.findUniqueOrThrow({ where: { id: inventory.id } })).currentQuantity, 17);
  const sale = await submit([firstLine, { productId: second.id, quantity: 5 }]);
  assert.equal(sale?.status, 201);
  const orderId = (await sale!.json()).data.id;
  assert.equal(await prisma.stockMovement.count({ where: { referenceId: orderId } }), 2);
  assert.equal((await prisma.inventory.findUniqueOrThrow({ where: { id: other.id } })).currentQuantity, 0);
  const changed = await sales.PATCH(request("sales", { ...member, id, isActive: false }, "PATCH"));
  assert.equal(changed?.status, 200);
  assert.ok(!(await options()).some(m => m.id === id));
  assert.equal((await issue())?.status, 400);
  assert.equal((await prisma.inventory.findUniqueOrThrow({ where: { id: inventory.id } })).currentQuantity, 14);
  const orders = async (date: string) => {
    const response = await report.GET(request("reports/sales?from=" + date + "&to=" + date));
    return (await response!.json()).data.orders.filter((o: { salesId: string }) => o.salesId === id);
  };
  assert.deepEqual((await orders("2026-12-26")).map((o: { quantity: number }) => o.quantity), [8, 3]);
  assert.deepEqual(await orders("2026-12-25"), []);
  assert.deepEqual(await orders("2026-12-27"), []);
  assert.ok((await orders("2026-12-26")).every((o: { invoiceNumber: string }) => o.invoiceNumber === invoiceNumber));
  const out = await import("@/app/api/v1/stock-out/route");
  const list = await out.GET(request("stock-out?search=" + invoiceNumber.toUpperCase()));
  assert.equal((await list!.json()).data.length, 2);

  const transfer = await import("@/app/api/v1/stock-in/transfer-in/route");
  const receipt = {
    sourceStoreName: "Test store",
    senderName: "Test sender", driverName: "Test driver", driverPhone: "0610000123",
    vehicleRegistration: "TR-" + randomUUID(),
    items: [{ productId: product.id, receivedQuantity: 2, damagedQuantity: 0, missingQuantity: 0 }],
  };
  const receive = (invoiceNumber?: string) => transfer.POST(request("stock-in/transfer-in", {
    ...receipt, invoiceNumber, requestId: randomUUID(),
  }));
  for (const field of ["senderName", "driverName", "driverPhone", "vehicleRegistration"]) {
    const rejected = await transfer.POST(request("stock-in/transfer-in", { ...receipt, requestId: randomUUID(), [field]: " " }));
    assert.equal(rejected?.status, 400);
  }
  assert.equal((await receive("x".repeat(61)))?.status, 400);
  const detailed = {
    ...receipt, requestId: randomUUID(), invoiceNumber, senderPhone: "0611122334",
    senderPosition: "Manager", vehicleType: "Truck", dispatchReference: "TO-" + randomUUID(),
    items: [{ productId: product.id, expectedQuantity: 5, receivedQuantity: 2, damagedQuantity: 1, missingQuantity: 2 }],
  };
  const postReceipt = () => transfer.POST(request("stock-in/transfer-in", detailed));
  assert.equal((await postReceipt())?.status, 201);
  assert.equal((await postReceipt())?.status, 201);
  assert.equal((await receive())?.status, 201);
  const incoming = await import("@/app/api/v1/stock-in/route");
  const found = await incoming.GET(request("stock-in?search=" + invoiceNumber));
  const saved = (await found!.json()).data[0];
  assert.equal(saved.invoiceNumber, invoiceNumber);
  assert.equal(saved.contactPerson, receipt.senderName);
  assert.equal(saved.driverPhone, receipt.driverPhone);
  assert.equal(saved.phone, detailed.senderPhone);
  assert.equal(saved.senderPosition, detailed.senderPosition);
  assert.equal(saved.vehicleType, detailed.vehicleType);
  assert.equal(saved.dispatchReference, detailed.dispatchReference);
  assert.equal(saved.items[0].damagedQuantity, 1);
  assert.equal(saved.items[0].missingQuantity, 2);
  assert.equal(saved.vehicleRegistration, receipt.vehicleRegistration);
  const byPlate = await incoming.GET(request("stock-in?search=" + receipt.vehicleRegistration.toLowerCase()));
  assert.equal((await byPlate!.json()).data.length, 2);
  assert.equal((await prisma.inventory.findUniqueOrThrow({ where: { id: inventory.id } })).currentQuantity, 18);
  await prisma.sales.update({ where: { id }, data: { isActive: true } });
  const noInvoice = await cash.POST(request("stock-out/cash-customer", { ...body, salesId: id }));
  assert.equal(noInvoice?.status, 201);
  assert.equal((await noInvoice!.json()).data.invoiceNumber, null);
  const third = await prisma.product.create({ data: { name: randomUUID() } });
  await prisma.inventory.create({ data: { productId: third.id, defaultProductId: third.id, currentQuantity: 4 } });
  const multiCash = await cash.POST(request("stock-out/cash-customer", {
    salesId: id, date: body.date, items: [firstLine, { productId: third.id, quantity: 2 }],
  }));
  assert.equal(multiCash?.status, 201);
  assert.equal((await multiCash!.json()).data.items.length, 2);
  const correction = await import("@/app/api/v1/stock-out/[id]/sales-details/route");
  const correctedId = (await prisma.stockOut.findFirstOrThrow({
    where: { salesId: id, invoiceNumber: null, items: { some: { productId: third.id } } },
  })).id;
  const before = await prisma.stockOut.findUniqueOrThrow({ where: { id: correctedId } });
  const replacement = await prisma.sales.create({ data: { name: "Replacement " + randomUUID(), isActive: true } });
  const balanceBefore = await prisma.inventory.findUniqueOrThrow({ where: { id: inventory.id } });
  const payload = { updatedAt: before.updatedAt.toISOString(), salesId: replacement.id, invoiceNumber: "INV-001", reason: "Correct sales and invoice" };
  const correct = (body: object) => correction.POST(request("stock-out/" + correctedId + "/sales-details", body), {
    params: Promise.resolve({ id: correctedId }),
  });
  assert.equal((await correct({ ...payload, salesId: randomUUID() }))?.status, 400);
  assert.equal((await correct(payload))?.status, 200);
  assert.equal((await correct(payload))?.status, 409);
  const after = await prisma.stockOut.findUniqueOrThrow({ where: { id: correctedId } });
  assert.equal(after.salesId, replacement.id);
  assert.equal(after.invoiceNumber, "INV-001");
  assert.equal(after.referenceNumber, before.referenceNumber);
  const correctedReport = await report.GET(request("reports/sales?from=2026-12-26&to=2026-12-26"));
  const correctedOrder = (await correctedReport!.json()).data.orders.find((order: { id: string }) => order.id === correctedId);
  assert.equal(correctedOrder?.salesId, replacement.id);
  assert.equal(correctedOrder?.invoiceNumber, "INV-001");
  assert.equal((await prisma.inventory.findUniqueOrThrow({ where: { id: inventory.id } })).currentQuantity, balanceBefore.currentQuantity);
  assert.equal(await prisma.activityLog.count({ where: { referenceId: correctedId, action: "UPDATE" } }), 1);
  assert.equal((await correct({ ...payload, updatedAt: after.updatedAt.toISOString(), invoiceNumber: "" }))?.status, 200);
  assert.equal((await prisma.stockOut.findUniqueOrThrow({ where: { id: correctedId } })).invoiceNumber, null);
  await prisma.$disconnect();
});
