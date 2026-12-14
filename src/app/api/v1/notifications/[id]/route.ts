import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permission-guard";

type Context = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, { params }: Context) {
  try {
    const auth = await requirePermission(request, "notifications.read");
    if (auth.response) return auth.response;
    if (!auth.user) return NextResponse.json({ success: false, message: "Authentication required." }, { status: 401 });
    const { id } = await params;
    const data = await prisma.notification.findFirst({ where: { id, userId: auth.user.id } });
    if (!data) return NextResponse.json({ success: false, message: "Notification not found." }, { status: 404 });
    return NextResponse.json({ success: true, data });
  } catch (error) {
    console.error("NOTIFICATION DETAIL ERROR", error);
    return NextResponse.json({ success: false, message: "Unable to retrieve notification." }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest, { params }: Context) {
  try {
    const auth = await requirePermission(request, "notifications.manage");
    if (auth.response) return auth.response;
    if (!auth.user) return NextResponse.json({ success: false, message: "Authentication required." }, { status: 401 });
    const { id } = await params;
    const existing = await prisma.notification.findFirst({ where: { id, userId: auth.user.id }, select: { id: true } });
    if (!existing) return NextResponse.json({ success: false, message: "Notification not found." }, { status: 404 });
    const data = await prisma.notification.update({ where: { id }, data: { isRead: true, readAt: new Date() } });
    return NextResponse.json({ success: true, message: "Notification marked as read.", data });
  } catch (error) {
    console.error("NOTIFICATION UPDATE ERROR", error);
    return NextResponse.json({ success: false, message: "Unable to update notification." }, { status: 500 });
  }
}