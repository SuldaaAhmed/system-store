import { NotificationType } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permission-guard";
import { getPagination, paginationMeta } from "@/lib/pagination";

export async function GET(request: NextRequest) {
  try {
    const auth = await requirePermission(request, "notifications.read");
    if (auth.response) return auth.response;
    if (!auth.user) return NextResponse.json({ success: false, message: "Authentication required." }, { status: 401 });
    const params = new URL(request.url).searchParams;
    const { page, limit, skip } = getPagination(params);
    const onlyUnread = params.get("unread") === "true";
    const read = params.get("read");
    const type = params.get("type")?.toUpperCase();
    if ((read !== null && !["true", "false"].includes(read)) || (type && !Object.hasOwn(NotificationType, type))) {
      return NextResponse.json({ success: false, message: "Invalid notification filter." }, { status: 400 });
    }
    const where = { userId: auth.user.id, ...(type ? { type: type as NotificationType } : {}),
      ...(onlyUnread || read !== null ? { isRead: !onlyUnread && read === "true" } : {}) };
    const [data, total] = await prisma.$transaction([
      prisma.notification.findMany({ where, orderBy: { createdAt: "desc" }, skip, take: limit }),
      prisma.notification.count({ where }),
    ]);
    return NextResponse.json({ success: true, data, pagination: paginationMeta(page, limit, total) }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("NOTIFICATIONS LIST ERROR", error);
    return NextResponse.json({ success: false, message: "Unable to retrieve notifications." }, { status: 500 });
  }
}