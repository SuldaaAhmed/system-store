import { warehouseScope } from "@/modules/stock-out/transfer.service";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permission-guard";
import { getPagination, paginationMeta } from "@/lib/pagination";

export async function GET(request: NextRequest) {
  try {
    const auth = await requirePermission(request, "activity_logs.read");
    if (auth.response) return auth.response;
    if (!auth.user) return NextResponse.json({ success: false, message: "Authentication required." }, { status: 401 });
    const p = new URL(request.url).searchParams;
    const { page, limit, skip } = getPagination(p);
    const search = (p.get("search") ?? "").trim();
    const userId = p.get("userId");
    const module = p.get("module");
    const action = p.get("action");
    const referenceType = p.get("referenceType");
    const from = p.get("startDate");
    const to = p.get("endDate");
    const createdAt: { gte?: Date; lte?: Date } = {};
    if (from) { const d = new Date(from); if (Number.isNaN(d.getTime())) return NextResponse.json({ success: false, message: "Invalid startDate." }, { status: 400 }); d.setHours(0,0,0,0); createdAt.gte = d; }
    if (to) { const d = new Date(to); if (Number.isNaN(d.getTime())) return NextResponse.json({ success: false, message: "Invalid endDate." }, { status: 400 }); d.setHours(23,59,59,999); createdAt.lte = d; }
    const where = {
      AND: [{ OR: [{ warehouseId: null }, { warehouse: warehouseScope(auth.user) }] }],
      ...(userId ? { userId } : {}),
      ...(module ? { module } : {}),
      ...(action ? { action: action as never } : {}),
      ...(referenceType ? { referenceType } : {}),
      ...(from || to ? { createdAt } : {}),
      ...(search ? { OR: [{ description: { contains: search, mode: "insensitive" as const } }, { module: { contains: search, mode: "insensitive" as const } }, { referenceId: { contains: search, mode: "insensitive" as const } }] } : {}),
    };
    const [data, total] = await prisma.$transaction([
      prisma.activityLog.findMany({ where, include: { user: { select: { id: true, name: true, username: true } } }, orderBy: { createdAt: "desc" }, skip, take: limit }),
      prisma.activityLog.count({ where }),
    ]);
    return NextResponse.json({ success: true, data, pagination: paginationMeta(page, limit, total) }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("ACTIVITY LOG LIST ERROR", error);
    return NextResponse.json({ success: false, message: "Unable to retrieve activity logs." }, { status: 500 });
  }
}