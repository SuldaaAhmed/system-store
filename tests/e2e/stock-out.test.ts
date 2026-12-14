import assert from "node:assert/strict";
import { test } from "node:test";
import { NextRequest } from "next/server";

// These requests have no session cookie, so the auth guard returns before querying Prisma.
process.env.DATABASE_URL ??= "postgresql://fixture:fixture@127.0.0.1:1/unused";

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
