import assert from "node:assert/strict";
import { test } from "node:test";
import { NextRequest } from "next/server";

test("daily operations groups posted customer orders and preserves order-specific deliveries", async () => {
  assert.match(new URL(process.env.DATABASE_URL ?? "").pathname, /^[/]stockflow_operations_test_[a-f0-9]+$/);
  const { prisma } = await import("@/lib/prisma");
  const { createSession } = await import("@/lib/session");
  const { GET } = await import("@/app/api/v1/reports/daily-operations/route");
  const date = (value: string) => new Date(value);
  const start = date("2026-12-11T21:00:00Z");
  const end = date("2026-12-12T21:00:00Z");

  try {
    const permission = await prisma.permission.create({ data: { key: "reports.read", module: "reports", action: "read" } });
    const role = await prisma.role.create({ data: {
      name: "Report reader", permissions: { create: { permissionId: permission.id } },
    } });
    const actor = await prisma.user.create({ data: { name: "Operator", roleId: role.id } });
    const blocked = await prisma.user.create({ data: {} });
    const token = (await createSession(actor.id)).token;
    const denied = (await createSession(blocked.id)).token;
    const request = (day: string, session?: string) => new NextRequest(
      "http://localhost/api/v1/reports/daily-operations?date=" + day,
      { headers: session ? { cookie: "store_session=" + session } : {} },
    );

    const customer = await prisma.customer.create({ data: { fullName: "Ahmed", phone: "0712345678" } });
    const [alpha, beta] = await Promise.all([
      prisma.product.create({ data: { name: "Product A" } }),
      prisma.product.create({ data: { name: "Product B" } }),
    ]);
    const [ali, fatima] = await Promise.all([
      prisma.deliveryStaff.create({ data: { fullName: "Ali", phone: "0712345601" } }),
      prisma.deliveryStaff.create({ data: { fullName: "Fatima", phone: "0712345602" } }),
    ]);
    const common = { recordedById: actor.id, customerId: customer.id, type: "CUSTOMER" as const, date: start };
    await prisma.stockOut.create({ data: {
      ...common, referenceNumber: "ORDER-A", items: { create: [
        { productId: alpha.id, quantity: 10 }, { productId: beta.id, quantity: 20 },
      ] },
      delivery: { create: { referenceNumber: "DEL-A", deliveryStaffId: ali.id, status: "DELIVERED", deliveredAt: end } },
    } });
    await prisma.stockOut.create({ data: {
      ...common, referenceNumber: "ORDER-B", items: { create: { productId: alpha.id, quantity: 12 } },
      delivery: { create: { referenceNumber: "DEL-B", deliveryStaffId: fatima.id, status: "NOT_DELIVERED" } },
    } });
    await prisma.stockOut.create({ data: {
      ...common, referenceNumber: "ORDER-C", items: { create: { productId: alpha.id, quantity: 8 } },
    } });
    for (const [ref, orderDate, status] of [
      ["BEFORE", new Date(start.getTime() - 1), "COMPLETED"],
      ["AFTER", end, "COMPLETED"], ["NONPOSTED", start, "PARTIALLY_COMPLETED"],
    ] as const) {
      await prisma.stockOut.create({ data: {
        ...common, referenceNumber: ref, date: orderDate, status, items: { create: { productId: alpha.id, quantity: 99 } },
      } });
    }
    for (const [type, quantity] of [["CASH_CUSTOMER", 7], ["SAMPLE", 3], ["TRANSFER_OUT", 4]] as const) {
      await prisma.stockOut.create({ data: {
        referenceNumber: type, type, recordedById: actor.id, date: start, items: { create: { productId: alpha.id, quantity } },
      } });
    }
    for (const [type, receivedQuantity] of [["NEW_STOCK", 17], ["TRANSFER_IN", 5]] as const) {
      await prisma.stockIn.create({ data: {
        referenceNumber: type, type, receivedById: actor.id, date: start, items: { create: { productId: alpha.id, receivedQuantity } },
      } });
    }
    await prisma.adjustment.create({ data: {
      referenceNumber: "ADJ", direction: "INCREASE", createdAt: start, createdById: actor.id, reason: "Fixture",
      items: { create: { productId: alpha.id, quantity: 6 } },
    } });
    await prisma.damagedProduct.create({ data: {
      referenceNumber: "DMG", productId: alpha.id, quantity: 2, damagedAt: start, recordedById: actor.id, reason: "Fixture",
    } });
    await prisma.stockVerification.create({ data: {
      referenceNumber: "VER", verificationDate: start, createdById: actor.id,
      items: { create: { productId: alpha.id, systemQuantity: 10, physicalQuantity: 8, difference: -2 } },
    } });

    assert.equal((await GET(request("2026-12-12"))).status, 401);
    assert.equal((await GET(request("2026-12-12", denied))).status, 403);
    assert.equal((await GET(request("2026-02-30", token))).status, 400);
    const report = await GET(request("2026-12-12", token));
    assert.equal(report.status, 200, await report.clone().text());
    const { data } = await report.json();
    assert.deepEqual(data.summary, {
      customers: 1, stockIn: 22, stockOut: 64, transfers: 2, adjustments: 1, damaged: 2, verifications: 1,
    });
    assert.equal(data.customers.length, 1);
    const [summary] = data.customers;
    assert.equal(summary.total, 50);
    assert.deepEqual(summary.products, [{ name: "Product A", quantity: 30 }, { name: "Product B", quantity: 20 }]);
    const delivery = (ref: string) => summary.orders.find((order: { reference: string }) => order.reference === ref);
    assert.deepEqual(
      [delivery("ORDER-A").staff, delivery("ORDER-A").status, delivery("ORDER-A").deliveredAt],
      ["Ali", "DELIVERED", end.toISOString()],
    );
    assert.deepEqual(
      [delivery("ORDER-B").staff, delivery("ORDER-B").status, delivery("ORDER-B").deliveredAt],
      ["Fatima", "NOT_DELIVERED", null],
    );
    assert.equal(delivery("ORDER-C").staff, null);
    assert.equal(delivery("ORDER-C").status, null);
    assert.equal(data.verifications[0].items[0].difference, -2);
    assert.equal(data.adjustments[0].context, "Fixture");
    const next = await GET(request("2026-12-13", token));
    assert.equal((await next.json()).data.summary.stockOut, 99);
    assert.equal(await prisma.stockOut.count(), 9);
  } finally {
    await prisma.$disconnect();
  }
});
