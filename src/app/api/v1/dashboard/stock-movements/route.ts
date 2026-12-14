import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permission-guard";
import { getPagination, paginationMeta } from "@/lib/pagination";

export async function GET(request: NextRequest) {
  try {
    const auth = await requirePermission(request, "dashboard.read");
    if (auth.response) return auth.response;
    if (!auth.user) return NextResponse.json({ success: false, message: "Authentication required." }, { status: 401 });
    const params = new URL(request.url).searchParams;
    const { page, limit, skip } = getPagination(params, 10);
    const [data, total] = await prisma.$transaction([
      prisma.stockMovement.findMany({ where: { warehouseId: "default-warehouse" }, include: { product: { select: { id: true, name: true, unit: true } }, performedBy: { select: { id: true, name: true, username: true } } }, orderBy: { performedAt: "desc" }, skip, take: limit }),
      prisma.stockMovement.count({ where: { warehouseId: "default-warehouse" } }),
    ]);
    return NextResponse.json({ success: true, data, pagination: paginationMeta(page, limit, total) });
  } catch (error) {
    console.error("DASHBOARD MOVEMENTS ERROR", error);
    return NextResponse.json({ success: false, message: "Unable to load recent stock movements." }, { status: 500 });
  }
}