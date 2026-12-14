import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permission-guard";

export async function GET(request: NextRequest) {
  try {
    const auth = await requirePermission(request, "dashboard.read");
    if (auth.response) return auth.response;
    if (!auth.user) return NextResponse.json({ success: false, message: "Authentication required." }, { status: 401 });
    const now = new Date();
    const start = new Date(now); start.setHours(0,0,0,0);
    const end = new Date(now); end.setHours(23,59,59,999);
    const [products, categories, customers, users, inventory, lowStock, outOfStock, stockInToday, stockOutToday, deliveries] = await Promise.all([
      prisma.product.count({ where: { status: "ACTIVE" } }),
      prisma.category.count({ where: { status: "ACTIVE" } }),
      prisma.customer.count({ where: { status: "ACTIVE" } }),
      prisma.user.count({ where: { status: "ACTIVE" } }),
      prisma.inventory.aggregate({ where: { warehouseId: "default-warehouse", product: { status: "ACTIVE" } }, _sum: { currentQuantity: true } }),
      prisma.inventory.count({ where: { warehouseId: "default-warehouse", currentQuantity: { gt: 0 }, product: { status: "ACTIVE", minimumStock: { gt: 0 } } } }).then(async () => {
        const rows = await prisma.inventory.findMany({ where: { warehouseId: "default-warehouse", product: { status: "ACTIVE" } }, select: { currentQuantity: true, product: { select: { minimumStock: true } } } });
        return rows.filter(x => x.currentQuantity > 0 && x.currentQuantity <= x.product.minimumStock).length;
      }),
      prisma.inventory.count({ where: { warehouseId: "default-warehouse", currentQuantity: 0, product: { status: "ACTIVE" } } }),
      prisma.stockIn.count({ where: { date: { gte: start, lte: end } } }),
      prisma.stockOut.count({ where: { date: { gte: start, lte: end } } }),
      prisma.delivery.groupBy({ by: ["status"], _count: { _all: true } }),
    ]);
    return NextResponse.json({ success: true, data: {
      products, categories, customers, users,
      totalStockQuantity: inventory._sum.currentQuantity ?? 0,
      lowStock, outOfStock, stockInToday, stockOutToday,
      deliveries: Object.fromEntries(deliveries.map(x => [x.status, x._count._all])),
    } }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("DASHBOARD OVERVIEW ERROR", error);
    return NextResponse.json({ success: false, message: "Unable to load dashboard overview." }, { status: 500 });
  }
}