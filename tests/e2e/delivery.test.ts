import assert from "node:assert/strict";
import { test } from "node:test";
import { NextRequest } from "next/server";
import { randomUUID } from "node:crypto";

// These requests have no session cookie, so the auth guard returns before querying Prisma.
process.env.DATABASE_URL ??= "postgresql://fixture:fixture@127.0.0.1:1/unused";
const testUrl = process.env.DELIVERY_TEST_DATABASE_URL;
if (testUrl) {
  assert.equal(new URL(testUrl).hostname, "127.0.0.1");
  process.env.DATABASE_URL = testUrl;
}

test("performance requires a session", async () => {
  const { GET } = await import("@/app/api/v1/deliveries/performance/route");
  assert.equal((await GET(new NextRequest("http://localhost/performance")))?.status, 401);
});

test("staff totals, durations and pickup boundaries match delivery history", { skip: !testUrl }, async t => {
  const { prisma } = await import("@/lib/prisma");
  t.after(() => prisma.$disconnect());
  const { createSession } = await import("@/lib/session");
  const performance = await import("@/app/api/v1/deliveries/performance/route");
  const history = await import("@/app/api/v1/deliveries/route");
  const role = await prisma.role.upsert({
    where: { name: "Super Admin" }, update: {}, create: { name: "Super Admin", isSystem: true },
  });
  const user = await prisma.user.create({ data: { roleId: role.id } });
  const { token } = await createSession(user.id);
  const staff = () => prisma.deliveryStaff.create({ data: { fullName: randomUUID(), phone: "0100" } });
  const rider = await staff();
  const idle = await staff();
  const start = Date.parse("2026-12-26T21:00:00Z");
  for (const [offset, status, duration] of [
    [-1, "DELIVERED", 10], [0, "DELIVERED", 30], [100, "DELIVERED", 60],
    [200, "NOT_DELIVERED", null], [86399999, "ON_DELIVERY", null], [86400000, "ON_DELIVERY", null],
  ] as const) {
    const order = await prisma.stockOut.create({ data: {
      referenceNumber: randomUUID(), type: "CASH_CUSTOMER", recordedById: user.id,
    } });
    await prisma.delivery.create({ data: {
      referenceNumber: randomUUID(), stockOutId: order.id, deliveryStaffId: rider.id,
      status, pickedUpAt: new Date(start + offset),
      deliveredAt: duration ? new Date(start + offset + duration * 60000) : null,
    } });
  }
  const request = (query: string) => new NextRequest("http://localhost/api/v1/deliveries?" + query,
    { headers: { cookie: "store_session=" + token } });
  const dates = "startDate=2026-12-26T21:00:00Z&endDate=2026-12-27T20:59:59.999Z";
  assert.equal((await performance.GET(request("startDate=invalid")))?.status, 400);
  const { data } = await (await performance.GET(request(dates)))!.json();
  const row = (id: string) => data.find((p: { id: string }) => p.id === id);
  const result = row(rider.id);
  assert.deepEqual([result.total, result.delivered, result.failed, result.ongoing, result.averageMinutes], [4, 2, 1, 1, 45]);
  assert.equal(row(idle.id).total, 0);
  assert.equal(row(idle.id).averageMinutes, null);
  const list = await history.GET(request(dates + "&deliveryStaffId=" + rider.id));
  assert.equal((await list!.json()).pagination.total, result.total);
});

test("a delivery status update requires an authenticated session", async () => {
  const { PATCH } = await import("@/app/api/v1/deliveries/[id]/status/route");
  const request = new NextRequest("http://localhost/api/v1/deliveries/fixture/status", { method: "PATCH" });
  const response = await PATCH(request, { params: Promise.resolve({ id: "fixture" }) });
  assert.equal(response?.status, 401);
});
