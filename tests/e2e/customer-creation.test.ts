import assert from "node:assert/strict";
import { test } from "node:test";
import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { createSession } from "@/lib/session";
import { POST } from "@/app/api/v1/customers/route";

test("customer creation reports contact conflicts and prevents duplicate records", async () => {
  assert.match(new URL(process.env.DATABASE_URL ?? "").pathname, /^\/stockflow_customer_test_[a-f0-9]+$/);

  try {
    const role = await prisma.role.create({ data: { name: "Super Admin", isSystem: true } });
    const user = await prisma.user.create({ data: { username: "customer-test", roleId: role.id } });
    const { token } = await createSession(user.id);
    const create = (phone: string, email?: string) => POST(new NextRequest("http://localhost/api/v1/customers", {
      method: "POST",
      headers: { cookie: `store_session=${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ fullName: "Test Customer", phone, email }),
    }));
    const expectConflict = async (response: Response, fields: string[]) => {
      assert.equal(response.status, 409);
      const body = await response.json();
      assert.equal(body.code, "CUSTOMER_CONTACT_CONFLICT");
      assert.deepEqual(Object.keys(body.details), fields);
    };

    const first = await create(" 1001 ", " First@Example.test ");
    assert.equal(first.status, 201);
    const { data } = await first.json();
    assert.equal(data.phone, "1001");
    assert.equal(data.email, "first@example.test");
    assert.equal((await create("1002", "second@example.test")).status, 201);

    await expectConflict(await create("1001", "unique@example.test"), ["phone"]);
    await expectConflict(await create("1003", "FIRST@example.test"), ["email"]);
    await expectConflict(await create("1001", "SECOND@example.test"), ["phone", "email"]);
    assert.equal(await prisma.customer.count(), 2);

    const blank = await create("1003", "  ");
    assert.equal(blank.status, 201);
    assert.equal((await blank.json()).data.email, null);
    assert.equal((await create("1004")).status, 201);
    assert.equal((await create("1005", "invalid-email")).status, 400);
    assert.equal((await create(" ", "valid@example.test")).status, 400);
    assert.equal((await create("1".repeat(31))).status, 400);

    const concurrent = await Promise.all([
      create("1005", "race@example.test"),
      create("1005", "RACE@example.test"),
    ]);
    assert.deepEqual(concurrent.map(({ status }) => status).sort(), [201, 409]);
    await expectConflict(concurrent.find(({ status }) => status === 409)!, ["phone", "email"]);
    await assert.rejects(
      prisma.customer.create({ data: { fullName: "Direct duplicate", phone: "1006", email: "RACE@example.test" } }),
      { code: "P2002" }
    );

    await prisma.$executeRaw`ALTER TABLE "customers" ADD CONSTRAINT "test_reject_phone" CHECK ("phone" <> '1006')`;
    try {
      const response = await create("1006", "available@example.test");
      assert.equal(response.status, 500);
      assert.equal((await response.json()).message, "Failed to create customer.");
    } finally {
      await prisma.$executeRaw`ALTER TABLE "customers" DROP CONSTRAINT "test_reject_phone"`;
    }

    assert.equal(await prisma.customer.count(), 5);
    assert.equal((await create("1006", "f_rst@example.test")).status, 201);
  } finally {
    await prisma.$disconnect();
  }
});
