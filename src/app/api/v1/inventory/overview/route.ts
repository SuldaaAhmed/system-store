import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permission-guard";

export async function GET(request: NextRequest) {
  try {
    const auth = await requirePermission(
      request,
      "inventory.read"
    );

    if (auth.response) {
      return auth.response;
    }

    const [totalProducts, inventoryRecords, aggregate] =
      await Promise.all([
        prisma.product.count({
          where: {
            status: "ACTIVE",
          },
        }),

        prisma.inventory.findMany({
          where: { warehouseId: "default-warehouse",
            product: {
              status: "ACTIVE",
            },
          },
          select: {
            currentQuantity: true,
            product: {
              select: {
                minimumStock: true,
              },
            },
          },
        }),

        prisma.inventory.aggregate({
          where: { warehouseId: "default-warehouse",
            product: {
              status: "ACTIVE",
            },
          },
          _sum: {
            currentQuantity: true,
          },
        }),
      ]);

    let inStockProducts = 0;
    let lowStockProducts = 0;
    let outOfStockProducts = 0;

    for (const item of inventoryRecords) {
      const quantity = item.currentQuantity;
      const minimumStock = item.product.minimumStock;

      if (quantity <= 0) {
        outOfStockProducts++;
      } else if (quantity <= minimumStock) {
        lowStockProducts++;
      } else {
        inStockProducts++;
      }
    }

    const totalStockQuantity =
      aggregate._sum.currentQuantity ?? 0;

    return NextResponse.json(
      {
        success: true,
        message: "Inventory overview retrieved successfully.",
        data: {
          totalProducts,
          totalInventoryRecords: inventoryRecords.length,
          totalStockQuantity,
          inStockProducts,
          lowStockProducts,
          outOfStockProducts,
        },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("GET INVENTORY OVERVIEW ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to retrieve inventory overview.",
      },
      { status: 500 }
    );
  }
}