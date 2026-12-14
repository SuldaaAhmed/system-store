import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permission-guard";

export async function PATCH(request: NextRequest) {
  try {
    const auth = await requirePermission(request, "notifications.manage");
    if (auth.response) return auth.response;
    if (!auth.user) return NextResponse.json({ success: false, message: "Authentication required." }, { status: 401 });
    const result = await prisma.notification.updateMany({ where: { userId: auth.user.id, isRead: false }, data: { isRead: true, readAt: new Date() } });
    return NextResponse.json({ success: true, message: "All notifications marked as read.", data: { updatedCount: result.count } });
  } catch (error) {
    console.error("MARK ALL READ ERROR", error);
    return NextResponse.json({ success: false, message: "Unable to mark notifications as read." }, { status: 500 });
  }
}