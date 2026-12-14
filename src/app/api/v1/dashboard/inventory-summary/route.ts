import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permission-guard";

export async function GET(request: NextRequest) {
  const auth = await requirePermission(request, "dashboard.read");
  if (auth.response) return auth.response;
  const days = Number(request.nextUrl.searchParams.get("days") ?? 14);
  if (!Number.isInteger(days) || days < 1 || days > 366) {
    return NextResponse.json({ success: false, message: "Use a date range of 1 to 366 days." }, { status: 400 });
  }
  const now = new Date();
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - days + 1);
  const dateKey = (d: Date) => [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join("-");
  const points = Array.from({ length: days }, (_, index) => {
    const d = new Date(start);
    d.setDate(start.getDate() + index);
    return { date: dateKey(d), label: d.toLocaleDateString("en-KE", { day: "numeric", month: "short" }), stockIn: 0, stockOut: 0 };
  });
  const byDate = new Map(points.map(point => [point.date, point]));
  try {
    const movements = await prisma.stockMovement.findMany({
      where: { warehouseId: "default-warehouse", referenceType: { not: "STOCK_OUT_CORRECTION" }, performedAt: { gte: start, lte: now } },
      select: { performedAt: true, direction: true, quantity: true },
    });
    for (const movement of movements) {
      const point = byDate.get(dateKey(movement.performedAt));
      if (point) point[movement.direction === "IN" ? "stockIn" : "stockOut"] += movement.quantity;
    }
    return NextResponse.json({ success: true, data: {
      from: dateKey(start), to: dateKey(now), points,
      totalIn: points.reduce((n, p) => n + p.stockIn, 0),
      totalOut: points.reduce((n, p) => n + p.stockOut, 0),
    } });
  } catch (error) {
    console.error("Dashboard movement summary failed", error);
    return NextResponse.json({ success: false, message: "Unable to load inventory summary." }, { status: 500 });
  }
}
