
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permission-guard";

// ==========================================
// GET ALL INVENTORY
// ==========================================

export async function GET(request: NextRequest) {
  try {
    const auth = await requirePermission(request, "inventory.read");

    if (auth.response) return auth.response;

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
    const productStatus = searchParams.get("status");

    if (
      productStatus &&
      !["ACTIVE", "INACTIVE"].includes(productStatus)
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Status must be ACTIVE or INACTIVE.",
        },
        { status: 400 }
      );
    }

    // Inventory filter
    const where = {
      product: {
        ...(search
          ? {
              name: {
                contains: search,
                mode: "insensitive" as const,
              },
            }
          : {}),
        ...(categoryId ? { categoryId } : {}),
        ...(productStatus
          ? {
              status: productStatus as "ACTIVE" | "INACTIVE",
            }
          : {}),
      },
    };

    // Get inventory records
    const [inventory, total] = await Promise.all([
      prisma.inventory.findMany({
        where: { ...where, warehouseId: "default-warehouse" },
        include: {
          product: {
            select: {
              id: true,
              name: true,
              unit: true,
              minimumStock: true,
              status: true,
              categoryId: true,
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
          updatedAt: "desc",
        },
        skip: (page - 1) * limit,
        take: limit,
      }),

      prisma.inventory.count({ where: { ...where, warehouseId: "default-warehouse" } }),
    ]);

    // Format response to match frontend InventoryItem
    const data = inventory.map((item) => {
      const quantity = item.currentQuantity;
      const minimumStock = item.product.minimumStock;

      let stockStatus: "in_stock" | "low_stock" | "out_of_stock";

      if (quantity <= 0) {
        stockStatus = "out_of_stock";
      } else if (quantity <= minimumStock) {
        stockStatus = "low_stock";
      } else {
        stockStatus = "in_stock";
      }

      return {
        id: item.id,
        productId: item.productId,
        name: item.product.name,
        categoryId: item.product.categoryId,
        category: item.product.category?.name ?? null,
        unit: item.product.unit,
        quantity,
        minStockLevel: minimumStock,
        status: stockStatus,
        lastMovementAt: item.updatedAt,
        createdAt: item.createdAt,
        updatedAt: item.updatedAt,
      };
    });

    return NextResponse.json({
      success: true,
      message: "Inventory retrieved successfully.",
      data,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("GET INVENTORY ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to retrieve inventory.",
      },
      { status: 500 }
    );
  }
}
