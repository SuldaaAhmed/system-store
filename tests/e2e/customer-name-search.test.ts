import assert from "node:assert/strict";
import { test } from "node:test";
import { customerNameScore } from "@/services/customer-name-search";
import { randomUUID } from "node:crypto";
import { NextRequest } from "next/server";

test("customer names match spelling differences, case, spaces and accents", () => {
  assert.equal(customerNameScore("  BISHAARO  2 SHOP ", "Bishaaro 2 shop"), 100);
  assert.ok(customerNameScore("Bisharo 2 shop", "Bishaaro 2 shop") > 0);
  assert.ok(customerNameScore("Bisharo", "Bishaaro 2 shop") > 0);
  assert.equal(customerNameScore("Café Shop", "Cafe shop"), 100);
  assert.ok(customerNameScore("Bisharo 2 shop", "Bisharo 2 shop") > customerNameScore("Bisharo 2 shop", "Bishaaro 2 shop"));
});

test("shop numbers and unrelated customers stay distinct", () => {
  assert.equal(customerNameScore("Bisharo 2 shop", "Bishaaro 3 shop"), 0);
  assert.equal(customerNameScore("Bisharo 2 shop", "Bishaaro 20 shop"), 0);
  assert.equal(customerNameScore("Bisharo 2 shop", "Ahmed Wholesale"), 0);
  assert.equal(customerNameScore("", "Bishaaro 2 shop"), 0);
  assert.equal(customerNameScore("Bi", "Ahmed"), 0);
});

const testUrl = process.env.CUSTOMER_TEST_DATABASE_URL;
test("ranked customer search preserves pagination, filters, contacts and suggestion permissions", { skip: !testUrl }, async t => {
  assert.equal(new URL(testUrl!).hostname, "127.0.0.1");
  process.env.DATABASE_URL = testUrl;
  const { prisma } = await import("@/lib/prisma");
  const { createSession } = await import("@/lib/session");
  const customers = await import("@/app/api/v1/customers/route");
  const similar = await import("@/app/api/v1/customers/similar/route");
  t.after(() => prisma.$disconnect());
  const role = await prisma.role.upsert({
    where: { name: "Super Admin" }, update: {},
    create: { name: "Super Admin", isSystem: true },
  });
  const user = await prisma.user.create({ data: { roleId: role.id } });
  const { token } = await createSession(user.id);
  const suffix = randomUUID();
  const name = "Bisharo 2 shop " + suffix;
  const exact = await prisma.customer.create({ data: { fullName: name, phone: randomUUID(), city: "Nairobi" } });
  const close = await prisma.customer.create({ data: { fullName: "Bishaaro 2 shop " + suffix, phone: randomUUID() } });
  await prisma.customer.create({ data: { fullName: "Bishaaro 3 shop " + suffix, phone: randomUUID() } });
  const inactive = await prisma.customer.create({ data: { fullName: "Bishaaro 2 shop " + suffix, phone: randomUUID(), status: "INACTIVE" } });
  const request = (query: string, session = token) => new NextRequest("http://localhost/api/v1/customers?" + query, {
    headers: { cookie: "store_session=" + session },
  });
  const search = "search=" + encodeURIComponent(name) + "&status=ACTIVE&limit=1";
  const first = await (await customers.GET(request(search)))!.json();
  assert.equal(first.pagination.total, 2);
  assert.equal(first.data[0].id, exact.id);
  const second = await (await customers.GET(request(search + "&page=2")))!.json();
  assert.equal(second.data[0].id, close.id);
  const historical = await (await customers.GET(request("search=" + encodeURIComponent(name) + "&status=INACTIVE")))!.json();
  assert.equal(historical.data[0].id, inactive.id);
  const phone = await (await customers.GET(request("search=" + encodeURIComponent(exact.phone))))!.json();
  assert.equal(phone.data[0].id, exact.id);
  const createPermission = await prisma.permission.upsert({
    where: { key: "customers.create" }, update: {},
    create: { key: "customers.create", module: "customers", action: "create" },
  });
  const creatorRole = await prisma.role.create({ data: {
    name: randomUUID(), permissions: { create: { permissionId: createPermission.id } },
  } });
  const creator = await prisma.user.create({ data: { roleId: creatorRole.id } });
  const creatorToken = (await createSession(creator.id)).token;
  const suggestions = await similar.GET(request("name=" + encodeURIComponent(name), creatorToken));
  assert.equal(suggestions?.status, 200);
  assert.ok((await suggestions!.json()).data.some((row: { id: string }) => row.id === close.id));
  assert.equal((await customers.GET(request(search, creatorToken)))?.status, 403);
  assert.equal((await similar.GET(new NextRequest("http://localhost/api/v1/customers/similar?name=Bisharo")))?.status, 401);
});
