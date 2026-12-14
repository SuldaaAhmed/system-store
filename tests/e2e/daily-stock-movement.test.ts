import assert from "node:assert/strict";
import { test } from "node:test";
import { NextRequest } from "next/server";
import type { Prisma } from "@prisma/client";

test("daily stock movement rolls balances forward and leaves existing reports and inventory intact", async () => {
  assert.match(new URL(process.env.DATABASE_URL ?? "").pathname, /^[/]stockflow_daily_test_[a-f0-9]+$/);
  const { prisma } = await import("@/lib/prisma");
  const { createSession } = await import("@/lib/session");
  const { parseDailyStockPeriod } = await import("@/lib/daily-stock-movement-report");
  const daily = await import("@/app/api/v1/reports/daily-stock-movement/route");
  const catalog = await import("@/app/api/v1/reports/route");
  const day = (value: number) => new Date(Date.UTC(2026, 11, value));

  try {
    const actor = await prisma.user.findUniqueOrThrow({ where: { username: "dashboard-fixture" } });
    const [alpha] = await Promise.all([
      prisma.product.create({ data: { name: "Alpha bearings", createdAt: day(1), warehouseInventory: { create: { currentQuantity: 14 } } } }),
      prisma.product.create({ data: { name: "Bravo bolts", createdAt: day(3), warehouseInventory: { create: {} } } }),
      prisma.product.create({ data: { name: "Inactive fixture", status: "INACTIVE" } }),
    ]);
    const movement = (data: Pick<Prisma.StockMovementUncheckedCreateInput, "referenceType" | "referenceId" | "quantity" | "direction" | "movementType" | "performedAt" | "stockBefore" | "stockAfter">) =>
      prisma.stockMovement.create({ data: { ...data, productId: alpha.id, performedById: actor.id } });

    const opening = await prisma.stockIn.create({ data: {
      referenceNumber: "FIX-OPEN", type: "OPENING_BALANCE", date: day(1), receivedById: actor.id,
    } });
    await movement({ referenceType: "STOCK_IN", referenceId: opening.id, quantity: 10, direction: "IN",
      movementType: "STOCK_IN", performedAt: day(5), stockBefore: 0, stockAfter: 10 });

    const receipt = await prisma.stockIn.create({ data: {
      referenceNumber: "FIX-IN", type: "NEW_STOCK", date: day(2), receivedById: actor.id,
    } });
    await movement({ referenceType: "STOCK_IN", referenceId: receipt.id, quantity: 7, direction: "IN",
      movementType: "STOCK_IN", performedAt: day(5), stockBefore: 10, stockAfter: 17 });

    for (const [referenceNumber, status, quantity] of [
      ["FIX-OUT", "COMPLETED", 4], ["FIX-DRAFT-OUT", "PARTIALLY_COMPLETED", 100],
    ] as const) {
      const issue = await prisma.stockOut.create({ data: {
        referenceNumber, type: "SAMPLE", date: day(2), recordedById: actor.id, status,
      } });
      await movement({ referenceType: "STOCK_OUT", referenceId: issue.id, quantity, direction: "OUT",
        movementType: "STOCK_OUT", performedAt: day(5), stockBefore: 17, stockAfter: 17 - quantity });
    }

    for (const [referenceNumber, status, quantity] of [
      ["FIX-ADJ", "APPROVED", 3], ["FIX-CANCEL", "CANCELLED", 100], ["FIX-DRAFT", "DRAFT", 100],
    ] as const) {
      const adjustment = await prisma.adjustment.create({ data: {
        referenceNumber, direction: "INCREASE", status, createdById: actor.id, reason: "Fixture",
      } });
      await movement({ referenceType: "ADJUSTMENT", referenceId: adjustment.id, quantity, direction: "IN",
        movementType: "ADJUSTMENT_IN", performedAt: day(3), stockBefore: 13, stockAfter: 13 + quantity });
    }

    const damage = await prisma.damagedProduct.create({ data: {
      referenceNumber: "FIX-DAMAGE", productId: alpha.id, quantity: 2, reason: "Fixture", damagedAt: day(3), recordedById: actor.id,
    } });
    await movement({ referenceType: "DAMAGED_PRODUCT", referenceId: damage.id, quantity: 2, direction: "OUT",
      movementType: "DAMAGED_OUT", performedAt: day(3), stockBefore: 16, stockAfter: 14 });

    const { token } = await createSession(actor.id);
    const headers = { cookie: "store_session=" + token };
    const request = (path: string) => new NextRequest("http://localhost/api/v1/reports" + path, { headers });
    assert.equal((await daily.GET(new NextRequest("http://localhost/api/v1/reports/daily-stock-movement"))).status, 401);
    assert.equal((await daily.GET(request("/daily-stock-movement?startDate=2026-02-30"))).status, 400);
    assert.equal((await daily.GET(request("/daily-stock-movement?startDate=2026-12-04&endDate=2026-12-02"))).status, 400);
    assert.equal(parseDailyStockPeriod(new URLSearchParams(), day(4))?.startDate, "2026-12-04");

    const report = async (query: string) => {
      const result = await daily.GET(request("/daily-stock-movement?" + query));
      assert.equal(result.status, 200);
      return (await result.json()).data;
    };
    const { products } = await report("startDate=2026-12-01&endDate=2026-12-04");
    assert.deepEqual(products.map(({ name }: { name: string }) => name), ["Alpha bearings", "Bravo bolts"]);
    assert.deepEqual(products[0].days, [
      { date: "2026-12-01", openingBalance: 0, received: 10, stockOut: 0, closingBalance: 10 },
      { date: "2026-12-02", openingBalance: 10, received: 7, stockOut: 4, closingBalance: 13 },
      { date: "2026-12-03", openingBalance: 13, received: 3, stockOut: 2, closingBalance: 14 },
      { date: "2026-12-04", openingBalance: 14, received: 0, stockOut: 0, closingBalance: 14 },
    ]);
    assert.ok(products[1].days.every((row: { openingBalance: number; closingBalance: number }) =>
      row.openingBalance === 0 && row.closingBalance === 0));
    const oneDay = await report("startDate=2026-12-04");
    assert.deepEqual(oneDay.products[0].days, products[0].days.slice(-1));

    const existing = await catalog.GET(request(""));
    const { data: entries } = await existing.json() as { data: { key: string }[] };
    assert.equal(entries.length, 17);
    for (const { key } of entries) {
      const route = await import("../../src/app/api/v1/reports/" + key + "/route");
      const response = await route.GET(request("/" + key));
      assert.equal(response.status, 200, key);
      const payload = (await response.json()).data;
      assert.ok(key === "daily-operations" ? Array.isArray(payload.customers) : Array.isArray(payload), key);
    }
    assert.equal((await prisma.inventory.findUniqueOrThrow({ where: { productId_warehouseId: { productId: alpha.id, warehouseId: "default-warehouse" } } })).currentQuantity, 14);
    assert.equal(await prisma.stockMovement.count(), 8);
  } finally {
    await prisma.$disconnect();
  }
});
