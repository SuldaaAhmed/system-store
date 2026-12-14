import assert from "node:assert/strict";
import { test } from "node:test";
import { NextRequest } from "next/server";

// These requests have no session cookie, so the auth guard returns before querying Prisma.
process.env.DATABASE_URL ??= "postgresql://fixture:fixture@127.0.0.1:1/unused";

test("a delivery status update requires an authenticated session", async () => {
  const { PATCH } = await import("@/app/api/v1/deliveries/[id]/status/route");
  const request = new NextRequest("http://localhost/api/v1/deliveries/fixture/status", { method: "PATCH" });
  const response = await PATCH(request, { params: Promise.resolve({ id: "fixture" }) });
  assert.equal(response?.status, 401);
});
