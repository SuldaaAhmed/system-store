import { NextRequest, NextResponse } from "next/server";
import { createActivityLog } from "@/services/activity-log.service";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permission-guard";

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const auth = await requirePermission(request, "users.update", { superAdminOnly: true });
    if (auth.response) return auth.response;
    if (!auth.user) return NextResponse.json({ success: false, message: "Authentication required." }, { status: 401 });

    const { id } = await context.params;
    if (!id) return NextResponse.json({ success: false, message: "User ID is required." }, { status: 400 });

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ success: false, message: "Invalid request data." }, { status: 400 });
    }

    const status = (body as Record<string, unknown>).status;
    if (status !== "active" && status !== "inactive") {
      return NextResponse.json({ success: false, message: "Status must be active or inactive." }, { status: 400 });
    }

    const existing = await prisma.user.findUnique({ where: { id }, select: { id: true, role: { select: { name: true } } } });
    if (!existing) return NextResponse.json({ success: false, message: "User not found." }, { status: 404 });
    if (existing.id === auth.user.id || existing.role?.name === "Super Admin") return NextResponse.json({ success: false, message: "This account status is protected." }, { status: 403 });

    const prismaStatus = status === "active" ? "ACTIVE" : "INACTIVE";
    const user = await prisma.$transaction(async (tx) => {
      const updated = await tx.user.update({
      where: { id },
      data: { status: prismaStatus },
      select: { id: true, name: true, username: true, email: true, status: true, roleId: true, role: { select: { id: true, name: true } }, createdAt: true },
    });

      if (prismaStatus === "INACTIVE") await tx.session.deleteMany({ where: { userId: id } });
      await createActivityLog({
        userId: auth.user.id, action: "STATUS_CHANGE", module: "users", referenceType: "User",
        referenceId: id, description: status === "active" ? "User account activated." : "User account deactivated.",
        newData: { status: prismaStatus },
      }, tx);
      return updated;
    });

    return NextResponse.json({ success: true, message: "User status updated.", data: {
      ...user,
      status: status === "active" ? "active" : status,
      role: user.role,
    } });
  } catch (error) {
    console.error("UPDATE USER STATUS ERROR", error);
    return NextResponse.json({ success: false, message: "Unable to update user status." }, { status: 500 });
  }
}
