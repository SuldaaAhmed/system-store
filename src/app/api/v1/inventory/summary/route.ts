import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permission-guard";

export async function GET(request: NextRequest) {
  try {
    const auth = await requirePermission(request, "inventory.read");
    if (auth.response) return auth.response;

    const [activeProducts, records, aggregate] = await Promise.all([
      prisma.product.count({ where: { status: "ACTIVE" } }),
      prisma.inventory.findMany({
        where: { warehouseId: "default-warehouse", product: { status: "ACTIVE" } },
        select: { currentQuantity: true, product: { select: { minimumStock: true } } },
      }),
      prisma.inventory.aggregate({
        where: { warehouseId: "default-warehouse", product: { status: "ACTIVE" } },
        _sum: { currentQuantity: true },
      }),
    ]);

    let inStock = 0;
    let lowStock = 0;
    let outOfStock = 0;

    for (const record of records) {
      if (record.currentQuantity <= 0) outOfStock++;
      else if (record.currentQuantity <= record.product.minimumStock) lowStock++;
      else inStock++;
    }

    return NextResponse.json({
      success: true,
      data: {
        totalProducts: activeProducts,
        inStock,
        lowStock,
        outOfStock,
        totalUnits: aggregate._sum.currentQuantity ?? 0,
      },
    });
  } catch (error) {
    console.error("INVENTORY SUMMARY ERROR", error);
    return NextResponse.json({ success: false, message: "Unable to retrieve inventory summary." }, { status: 500 });
  }
}
