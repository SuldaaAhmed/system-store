import { businessMovement } from "@/lib/business-movement";

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permission-guard";

type RouteContext = {
  params: Promise<{
    productId: string;
  }>;
};

export async function GET(
  request: NextRequest,
  { params }: RouteContext
) {
  try {
    const auth = await requirePermission(request, "inventory.read");

    if (auth.response) {
      return auth.response;
    }

    const { productId } = await params;

    if (!productId) {
      return NextResponse.json(
        {
          success: false,
          message: "Product ID is required.",
        },
        { status: 400 }
      );
    }

    const inventory = await prisma.inventory.findUnique({
      where: { productId_warehouseId: { productId, warehouseId: "default-warehouse" } },
      include: {
        product: {
          select: {
            id: true,
            name: true,
            categoryId: true,
            category: {
              select: {
                name: true,
              },
            },
            unit: true,
            minimumStock: true,
            status: true,
            createdAt: true,
            updatedAt: true,
          },
        },
      },
    });

    if (!inventory) {
      return NextResponse.json(
        {
          success: false,
          message: "Inventory record not found for this product.",
        },
        { status: 404 }
      );
    }

    const quantity = inventory.currentQuantity;
    const minimumStock = inventory.product.minimumStock;

    let stockStatus: "in_stock" | "low_stock" | "out_of_stock";

    if (quantity <= 0) {
      stockStatus = "out_of_stock";
    } else if (quantity <= minimumStock) {
      stockStatus = "low_stock";
    } else {
      stockStatus = "in_stock";
    }

    // Last 30 days
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const movementWhere = {
      productId,
      performedAt: {
        gte: thirtyDaysAgo,
      },
    };

    const [recentMovements, movements30d] = await Promise.all([
      prisma.stockMovement.findMany({
        where: { warehouseId: "default-warehouse", productId },
        include: {
          product: {
            select: {
              name: true,
            },
          },
          performedBy: {
            select: {
              name: true,
              username: true,
            },
          },
        },
        orderBy: {
          performedAt: "desc",
        },
        take: 10,
      }),

      prisma.stockMovement.findMany({
        where: { ...movementWhere, warehouseId: "default-warehouse" },
        select: {
          movementType: true,
          referenceType: true, direction: true,
          quantity: true,
        },
      }),
    ]);

    const totalIn30d = movements30d.map(businessMovement)
      .filter((movement) => movement.direction === "IN")
      .reduce((total, movement) => total + movement.quantity, 0);

    const totalOut30d = movements30d.map(businessMovement)
      .filter((movement) => movement.direction === "OUT")
      .reduce((total, movement) => total + movement.quantity, 0);

    const adjustments30d = movements30d.filter((movement) =>
      ["ADJUSTMENT_IN", "ADJUSTMENT_OUT"].includes(
        movement.movementType
      )
    ).length;

    const item = {
      id: inventory.id,
      productId: inventory.productId,
      name: inventory.product.name,
      categoryId: inventory.product.categoryId ?? "",
      category: inventory.product.category?.name ?? null,
      unit: inventory.product.unit,
      quantity,
      minStockLevel: minimumStock,
      status: stockStatus,
      lastMovementAt: recentMovements[0]?.performedAt ?? null,
      createdAt: inventory.createdAt,
      updatedAt: inventory.updatedAt,
    };

    const formattedMovements = recentMovements.map((movement) => ({
      id: movement.id,
      productId: inventory.productId,
      productName: movement.product.name,
      type: movement.movementType,
      quantity:
        movement.direction === "OUT"
          ? -movement.quantity
          : movement.quantity,
      balanceAfter: movement.stockAfter,
      reference: movement.referenceId,
      note: movement.note,
      userName:
        movement.performedBy.name ??
        movement.performedBy.username,
      createdAt: movement.performedAt,
      updatedAt: movement.performedAt,
    }));

    return NextResponse.json(
      {
        success: true,
        message: "Inventory details retrieved successfully.",
        data: {
          item,
          stats: {
            totalIn30d,
            totalOut30d,
            adjustments30d,
          },
          recentMovements: formattedMovements,
        },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("GET INVENTORY PRODUCT ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to retrieve inventory details.",
      },
      { status: 500 }
    );
  }
}
