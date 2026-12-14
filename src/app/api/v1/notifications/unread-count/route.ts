import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permission-guard";

export async function GET(request: NextRequest) {
  try {
    const auth = await requirePermission(request, "notifications.read");
    if (auth.response) return auth.response;
    if (!auth.user) return NextResponse.json({ success: false, message: "Authentication required." }, { status: 401 });
    const count = await prisma.notification.count({ where: { userId: auth.user.id, isRead: false } });
    return NextResponse.json({ success: true, data: { unreadCount: count } }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("UNREAD COUNT ERROR", error);
    return NextResponse.json({ success: false, message: "Unable to retrieve unread count." }, { status: 500 });
  }
}