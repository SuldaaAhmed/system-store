import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permission-guard";

export async function GET(request: NextRequest) {
  try {
    const auth = await requirePermission(request, "inventory.read");

    if (auth.response) {
      return auth.response;
    }

    const { searchParams } = new URL(request.url);

    const page = Math.max(
      1,
      Number.parseInt(searchParams.get("page") || "1", 10) || 1
    );

    const limit = Math.min(
      100,
      Math.max(
        1,
        Number.parseInt(searchParams.get("limit") || "10", 10) || 10
      )
    );

    const search = searchParams.get("search")?.trim() || "";
    const categoryId = searchParams.get("categoryId");

    const inventory = await prisma.inventory.findMany({
      where: { warehouseId: "default-warehouse",
        currentQuantity: {
          gt: 0,
        },
        product: {
          status: "ACTIVE",
          ...(search
            ? {
                name: {
                  contains: search,
                  mode: "insensitive",
                },
              }
            : {}),
          ...(categoryId ? { categoryId } : {}),
        },
      },
      include: {
        product: {
          select: {
            id: true,
            name: true,
            unit: true,
            minimumStock: true,
            status: true,
            category: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        },
      },
      orderBy: {
        currentQuantity: "asc",
      },
    });

    // Prisma cannot directly compare Inventory.currentQuantity
    // with Product.minimumStock, so we filter the results here.
    const lowStockItems = inventory.filter(
      (item) =>
        item.currentQuantity > 0 && item.currentQuantity <= item.product.minimumStock
    );

    const total = lowStockItems.length;

    const data = lowStockItems
      .slice((page - 1) * limit, page * limit)
      .map((item) => ({
        id: item.id,
        productId: item.productId,
        productName: item.product.name,
        category: item.product.category,
        unit: item.product.unit,
        currentQuantity: item.currentQuantity,
        minimumStock: item.product.minimumStock,
        shortageQuantity:
          item.product.minimumStock - item.currentQuantity,
        stockStatus: "LOW_STOCK",
        updatedAt: item.updatedAt,
      }));

    return NextResponse.json(
      {
        success: true,
        message: "Low stock products retrieved successfully.",
        data,
        summary: {
          totalLowStockProducts: total,
        },
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("GET LOW STOCK ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to retrieve low stock products.",
      },
      { status: 500 }
    );
  }
}