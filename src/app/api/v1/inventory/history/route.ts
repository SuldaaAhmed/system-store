import { correctionLinks, describeMovement } from "@/services/movement-display";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permission-guard";

export async function GET(request: NextRequest) {
  try {
    const auth = await requirePermission(
      request,
      "inventory.history"
    );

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

    const productId = searchParams.get("productId");
    const search = searchParams.get("search")?.trim() || "";
    const movementType = searchParams.get("movementType");
    const direction = searchParams.get("direction");
    const from = searchParams.get("from");
    const to = searchParams.get("to");

    const allowedMovementTypes = [
      "STOCK_IN",
      "STOCK_OUT",
      "ADJUSTMENT",
      "ADJUSTMENT_IN",
      "ADJUSTMENT_OUT",
      "DAMAGED_OUT",
    ];

    if (
      movementType &&
      !allowedMovementTypes.includes(movementType)
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid movement type.",
        },
        { status: 400 }
      );
    }

    if (
      direction &&
      !["IN", "OUT"].includes(direction)
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid movement direction.",
        },
        { status: 400 }
      );
    }

    const fromDate = from ? new Date(from) : undefined;
    const toDate = to ? new Date(to) : undefined;

    if (
      (from && Number.isNaN(fromDate?.getTime())) ||
      (to && Number.isNaN(toDate?.getTime()))
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid date filter.",
        },
        { status: 400 }
      );
    }

    if (fromDate && toDate && fromDate > toDate) {
      return NextResponse.json(
        {
          success: false,
          message: "The from date cannot be after the to date.",
        },
        { status: 400 }
      );
    }

    const where = {
      ...(productId ? { productId } : {}),
      ...(movementType === "ADJUSTMENT"
        ? { movementType: { in: ["ADJUSTMENT_IN", "ADJUSTMENT_OUT"] as ("ADJUSTMENT_IN" | "ADJUSTMENT_OUT")[] } }
        : movementType ? {
            movementType:
              movementType as
                | "STOCK_IN"
                | "STOCK_OUT"
                | "ADJUSTMENT_IN"
                | "ADJUSTMENT_OUT"
                | "DAMAGED_OUT",
          }
        : {}),
      ...(direction
        ? {
            direction: direction as "IN" | "OUT",
          }
        : {}),
      ...(search
        ? {
            product: {
              name: {
                contains: search,
                mode: "insensitive" as const,
              },
            },
          }
        : {}),
      ...(fromDate || toDate
        ? {
            performedAt: {
              ...(fromDate ? { gte: fromDate } : {}),
              ...(toDate ? { lte: toDate } : {}),
            },
          }
        : {}),
    };

    const [movements, total, summary] = await Promise.all([
      prisma.stockMovement.findMany({
        where: { ...where, warehouseId: "default-warehouse" },
        include: {
          ...correctionLinks,
          product: {
            select: {
              id: true,
              name: true,
              unit: true,
              category: {
                select: {
                  id: true,
                  name: true,
                },
              },
            },
          },
          performedBy: {
            select: {
              id: true,
              name: true,
              username: true,
            },
          },
        },
        orderBy: {
          performedAt: "desc",
        },
        skip: (page - 1) * limit,
        take: limit,
      }),

      prisma.stockMovement.count({
        where: { ...where, warehouseId: "default-warehouse" },
      }),

      prisma.stockMovement.groupBy({
        by: ["direction"],
        where: { ...where, warehouseId: "default-warehouse" },
        _sum: {
          quantity: true,
        },
      }),
    ]);

    const totalIn =
      summary.find((item) => item.direction === "IN")?._sum
        .quantity ?? 0;

    const totalOut =
      summary.find((item) => item.direction === "OUT")?._sum
        .quantity ?? 0;

    return NextResponse.json(
      {
        success: true,
        message: "Inventory history retrieved successfully.",
        data: movements.map(describeMovement),
        summary: {
          totalMovements: total,
          totalStockIn: totalIn,
          totalStockOut: totalOut,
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
    console.error("GET INVENTORY HISTORY ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to retrieve inventory history.",
      },
      { status: 500 }
    );
  }
}