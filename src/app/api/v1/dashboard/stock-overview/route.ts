
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permission-guard";

export async function GET(request: NextRequest) {
  try {
    const auth = await requirePermission(request, "dashboard.read");

    if (auth.response) return auth.response;

    if (!auth.user) {
      return NextResponse.json(
        { success: false, message: "Authentication required." },
        { status: 401 }
      );
    }

    const rows = await prisma.inventory.findMany({
      where: { warehouseId: "default-warehouse", product: { status: "ACTIVE" } },
      include: {
        product: {
          include: {
            category: {
              select: { id: true, name: true },
            },
          },
        },
      },
    });

    const byCategory = new Map<
      string,
      { categoryId: string; category: string; products: number; quantity: number }
    >();

    let inStock = 0;
    let lowStock = 0;
    let outOfStock = 0;
    let totalQuantity = 0;

    for (const row of rows) {
      totalQuantity += row.currentQuantity;

      if (row.currentQuantity === 0) outOfStock++;
      else if (row.currentQuantity <= row.product.minimumStock) lowStock++;
      else inStock++;

      const category = row.product.category;

      if (!category) continue;

      const id = category.id;

      const old = byCategory.get(id) ?? {
        categoryId: id,
        category: category.name,
        products: 0,
        quantity: 0,
      };

      old.products++;
      old.quantity += row.currentQuantity;

      byCategory.set(id, old);
    }

    return NextResponse.json({
      success: true,
      data: {
        totalProducts: rows.length,
        totalQuantity,
        inStock,
        lowStock,
        outOfStock,
        categories: [...byCategory.values()],
      },
    });
  } catch (error) {
    console.error("DASHBOARD STOCK OVERVIEW ERROR", error);

    return NextResponse.json(
      { success: false, message: "Unable to load stock overview." },
      { status: 500 }
    );
  }
}
