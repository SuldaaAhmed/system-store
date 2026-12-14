import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permission-guard";

export async function GET(request: NextRequest) {
  try {
    const auth = await requirePermission(request, "dashboard.read");
    if (auth.response) return auth.response;
    if (!auth.user) return NextResponse.json({ success: false, message: "Authentication required." }, { status: 401 });
    const params = new URL(request.url).searchParams;
    const months = Math.min(24, Math.max(1, Number(params.get("months") ?? 6) || 6));
    const start = new Date(); start.setDate(1); start.setHours(0,0,0,0); start.setMonth(start.getMonth() - months + 1);
    const [movements, categories, inventory] = await Promise.all([
      prisma.stockMovement.findMany({ where: { warehouseId: "default-warehouse", referenceType: { not: "STOCK_OUT_CORRECTION" }, performedAt: { gte: start } }, select: { movementType: true, direction: true, quantity: true, performedAt: true } }),
      prisma.category.findMany({ where: { status: "ACTIVE" }, select: { name: true, _count: { select: { products: true } } }, orderBy: { name: "asc" } }),
      prisma.inventory.findMany({ where: { warehouseId: "default-warehouse", product: { status: "ACTIVE" } }, select: { currentQuantity: true, product: { select: { minimumStock: true } } } }),
    ]);
    const buckets = new Map<string, { month: string; stockIn: number; stockOut: number }>();
    for (let i = 0; i < months; i++) { const d = new Date(start); d.setMonth(start.getMonth() + i); const key = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}`; buckets.set(key, { month: key, stockIn: 0, stockOut: 0 }); }
    for (const m of movements) { const key = `${m.performedAt.getFullYear()}-${String(m.performedAt.getMonth()+1).padStart(2,"0")}`; const b = buckets.get(key); if (b) { if (m.direction === "IN") b.stockIn += m.quantity; else b.stockOut += m.quantity; } }
    const stockStatus = { inStock: inventory.filter(x => x.currentQuantity > x.product.minimumStock).length, lowStock: inventory.filter(x => x.currentQuantity > 0 && x.currentQuantity <= x.product.minimumStock).length, outOfStock: inventory.filter(x => x.currentQuantity === 0).length };
    return NextResponse.json({ success: true, data: { stockInVsStockOut: [...buckets.values()], monthlyMovements: [...buckets.values()], productsByCategory: categories.map(x => ({ category: x.name, products: x._count.products })), stockStatus } });
  } catch (error) {
    console.error("DASHBOARD CHARTS ERROR", error);
    return NextResponse.json({ success: false, message: "Unable to load dashboard charts." }, { status: 500 });
  }
}