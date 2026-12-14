import assert from "node:assert/strict";
import { test } from "node:test";
import { NextRequest } from "next/server";

// These requests have no session cookie, so the auth guard returns before querying Prisma.
process.env.DATABASE_URL ??= "postgresql://fixture:fixture@127.0.0.1:1/unused";

test("each receipt route requires an authenticated session", async () => {
  const routes = await Promise.all([
    import("@/app/api/v1/stock-in/new-stock/route"),
    import("@/app/api/v1/stock-in/customer-return/route"),
    import("@/app/api/v1/stock-in/transfer-in/route"),
    import("@/app/api/v1/stock-in/opening-balance/route"),
  ]);
  for (const { POST } of routes) {
    const response = await POST(new NextRequest("http://localhost/api/v1/stock-in", { method: "POST" }));
    assert.equal(response.status, 401);
  }
});

test("Stock In list and detail require a session and the list has no POST handler", async () => {
  const list = await import("@/app/api/v1/stock-in/route");
  const detail = await import("@/app/api/v1/stock-in/[id]/route");
  assert.equal("POST" in list, false);
  const request = new NextRequest("http://localhost/api/v1/stock-in");
  const context = { params: Promise.resolve({ id: "fixture" }) };
  assert.equal((await list.GET(request)).status, 401);
  assert.equal((await detail.GET(request, context)).status, 401);
  const edit = new NextRequest("http://localhost/api/v1/stock-in/fixture", { method: "PATCH" });
  assert.equal((await detail.PATCH(edit, context)).status, 401);
});
