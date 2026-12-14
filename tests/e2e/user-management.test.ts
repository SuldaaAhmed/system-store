import assert from "node:assert/strict";
import { test } from "node:test";
import { NextRequest } from "next/server";

test("StockFlow user management and cookie sessions", async () => {
  const database = new URL(process.env.DATABASE_URL ?? "");
  assert.match(database.pathname, /^[/]stockflow_rbac_test_[a-f0-9]+$/);
  const { prisma } = await import("@/lib/prisma");
  const { hashPassword, verifyPassword } = await import("@/lib/password");
  const loginRoute = await import("@/app/api/v1/auth/login/route");
  const me = await import("@/app/api/v1/auth/me/route");
  const logout = await import("@/app/api/v1/auth/logout/route");
  const refresh = await import("@/app/api/v1/auth/refresh/route");
  const usersReport = await import("@/app/api/v1/reports/users/route");
  const users = await import("@/app/api/v1/users/route");
  const detail = await import("@/app/api/v1/users/[id]/route");
  const status = await import("@/app/api/v1/users/[id]/status/route");
  const passwordRoute = await import("@/app/api/v1/users/[id]/password/route");
  const roles = await import("@/app/api/v1/roles/route");
  const roleDetail = await import("@/app/api/v1/roles/[id]/route");
  const rolePermissions = await import("@/app/api/v1/roles/[id]/permissions/route");
  const password = "FixturePassword2026";
  const request = (method: string, cookie?: string, body?: unknown, path = "") =>
    new NextRequest("http://localhost/api/v1/" + path, {
      method, headers: cookie ? { cookie } : undefined,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  const context = (id: string) => ({ params: Promise.resolve({ id }) });
  const login = (identifier: string, value = password) =>
    loginRoute.POST(request("POST", undefined, { identifier, password: value }));
  const session = async (username: string, value = password) => {
    const response = await login(username, value);
    assert.equal(response.status, 200);
    const cookie = response.headers.get("set-cookie");
    assert.match(cookie ?? "", /HttpOnly/i);
    assert.match(cookie ?? "", /Max-Age=[1-9]/i);
    const result = await response.json();
    assert.equal(result.user.passwordHash, undefined);
    assert.equal(result.session, undefined);
    return { cookie: cookie!.split(";")[0], user: result.user };
  };

  try {
    const rootRole = await prisma.role.findUniqueOrThrow({ where: { name: "Super Admin" } });
    const root = await prisma.user.create({
      data: { username: "rbac-root", roleId: rootRole.id, passwordHash: await hashPassword(password) },
    });
    const rootSession = await session("rbac-root");
    assert.equal((await login("rbac-root", "Incorrect1")).status, 401);
    assert.equal((await loginRoute.POST(request("POST", undefined, null))).status, 400);
    const create = (username: string, roleId: string, cookie = rootSession.cookie, email?: string) =>
      users.POST(request("POST", cookie, { username, name: username, roleId, email, password }));
    assert.equal((await create("another-root", rootRole.id)).status, 403);
    assert.equal((await users.GET(request("GET"))).status, 401);

    for (const [roleName, canViewUsers, canExport] of [
      ["Admin", true, true], ["Manager", false, true], ["Storekeeper", false, false],
    ] as const) {
      const role = await prisma.role.findUniqueOrThrow({ where: { name: roleName } });
      const username = roleName.toLowerCase();
      const response = await create(username, role.id, rootSession.cookie, username + "@example.test");
      assert.equal(response.status, 201);
      const { data: created } = await response.json();
      assert.equal(created.status, "ACTIVE");
      assert.equal(created.passwordHash, undefined);
      const record = await prisma.user.findUniqueOrThrow({ where: { id: created.id } });
      assert.notEqual(record.passwordHash, password);
      assert.equal(await verifyPassword(password, record.passwordHash!), true);
      assert.equal((await create(username, role.id)).status, 409);
      assert.equal((await create(username + "-duplicate", role.id, rootSession.cookie, username + "@example.test")).status, 409);

      const actor = await session(username);
      assert.equal(actor.user.roleName, roleName);
      assert.equal(actor.user.permissions.includes("reports.export"), canExport);
      assert.equal(actor.user.permissions.includes("users.create"), false);
      assert.equal((await me.GET(request("GET", actor.cookie))).status, 200);
      assert.equal((await users.GET(request("GET", actor.cookie))).status, canViewUsers ? 200 : 403);
      assert.equal((await usersReport.GET(request("GET", actor.cookie))).status, canViewUsers ? 200 : 403);
      assert.equal((await create("denied", role.id, actor.cookie)).status, 403);
      assert.equal((await detail.PATCH(request("PATCH", actor.cookie, { roleId: rootRole.id }), context(created.id))).status, 403);
      assert.equal((await status.PATCH(request("PATCH", rootSession.cookie, { status: "inactive" }), context(root.id))).status, 403);
      assert.equal((await detail.PATCH(request("PATCH", rootSession.cookie, { roleId: rootRole.id }), context(created.id))).status, 403);
      assert.equal((await detail.PATCH(request("PATCH", rootSession.cookie, { name: "Updated name" }), context(created.id))).status, 200);
      const result = await detail.GET(request("GET", rootSession.cookie), context(created.id));
      assert.ok((await result.json()).data.lastLoginAt);

      assert.equal((await status.PATCH(request("PATCH", rootSession.cookie, { status: "inactive" }), context(created.id))).status, 200);
      assert.equal((await login(username)).status, 401);
      assert.equal((await me.GET(request("GET", actor.cookie))).status, 401);
      assert.equal((await users.GET(request("GET", actor.cookie))).status, 401);
      assert.equal((await status.PATCH(request("PATCH", rootSession.cookie, { status: "active" }), context(created.id))).status, 200);
      assert.equal((await me.GET(request("GET", actor.cookie))).status, 401);
      const reactivated = await session(username);

      const newPassword = "ChangedFixture2027";
      assert.equal((await passwordRoute.POST(request("POST", rootSession.cookie, { newPassword: "weak" }), context(created.id)))?.status, 400);
      assert.equal((await passwordRoute.POST(request("POST", rootSession.cookie, { newPassword }), context(created.id)))?.status, 200);
      assert.equal((await me.GET(request("GET", reactivated.cookie))).status, 401);
      assert.equal((await login(username)).status, 401);
      const reset = await session(username, newPassword);
      const refreshResults = await Promise.all([
        refresh.POST(request("POST", reset.cookie)), refresh.POST(request("POST", reset.cookie)),
      ]);
      assert.deepEqual(refreshResults.map(({ status }) => status).sort(), [200, 401]);
      const refreshedCookie = refreshResults.find(({ status }) => status === 200)!.headers.get("set-cookie")!.split(";")[0];
      assert.equal((await me.GET(request("GET", reset.cookie))).status, 401);
      assert.equal((await me.GET(request("GET", refreshedCookie))).status, 200);
      assert.equal((await logout.POST(request("POST", refreshedCookie))).status, 200);
      assert.equal((await users.GET(request("GET", refreshedCookie))).status, 401);
      const expired = await session(username, newPassword);
      await prisma.session.updateMany({ where: { userId: created.id }, data: { expires: new Date(0) } });
      assert.equal((await me.GET(request("GET", expired.cookie))).status, 401);

      const audit = await prisma.activityLog.findMany({ where: { referenceId: created.id, userId: root.id } });
      assert.equal(audit.filter(({ action }) => action === "STATUS_CHANGE").length, 2);
      assert.ok(audit.some(({ action }) => action === "CREATE"));
      assert.ok(audit.some(({ description }) => description.includes("password reset")));
      assert.ok(!JSON.stringify(audit).includes(newPassword));
    }

    const roleResponse = await roles.POST(request("POST", rootSession.cookie, {
      name: "Fixture custom role", permissions: ["products.read"],
    }));
    assert.equal(roleResponse.status, 201);
    const { data: role } = await roleResponse.json();
    const grant = await prisma.permission.findUniqueOrThrow({ where: { key: "dashboard.read" } });
    const update = await rolePermissions.PUT(request("PUT", rootSession.cookie, { permissionIds: [grant.id] }), context(role.id));
    assert.equal(update.status, 200);
    assert.equal(await prisma.activityLog.count({ where: { referenceId: role.id, userId: root.id } }), 2);
    const patch = await roleDetail.PATCH(request("PATCH", rootSession.cookie, {
      description: "Updated custom role", permissions: ["dashboard.read", "inventory.read"],
    }), context(role.id));
    assert.equal(patch.status, 200);
    const grants = await prisma.rolePermission.findMany({ where: { roleId: role.id }, include: { permission: true } });
    assert.deepEqual(grants.map(({ permission }) => permission.key).sort(), ["dashboard.read", "inventory.read"]);
    const filtered = await users.GET(request("GET", rootSession.cookie, undefined, "users?status=active&search=storekeeper"));
    assert.equal((await filtered.json()).data.length, 1);
  } finally {
    await prisma.$disconnect();
  }
});
