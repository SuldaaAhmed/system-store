import { businessTotals } from "@/lib/business-movement";
import { correctionLinks, describeMovement } from "@/services/movement-display";

import { NextRequest, NextResponse } from "next/server";
import {
  MovementDirection,
  Prisma,
  StockMovementType,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permission-guard";

type RouteContext = {
  params: Promise<{ id: string }>;
};

// ==========================================
// GET PRODUCT HISTORY
// ==========================================

export async function GET(
  request: NextRequest,
  { params }: RouteContext
) {
  try {
    const auth = await requirePermission(request, "products.read");

    if (auth.response) return auth.response;

    const { id } = await params;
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

    const movementType = searchParams.get("movementType");
    const direction = searchParams.get("direction");
    const from = searchParams.get("from");
    const to = searchParams.get("to");

    // Check product
    const product = await prisma.product.findUnique({
      where: { id },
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
        inventory: {
          select: {
            currentQuantity: true,
          },
        },
      },
    });

    if (!product) {
      return NextResponse.json(
        {
          success: false,
          message: "Product not found.",
        },
        { status: 404 }
      );
    }

    // Validate movement type
    const allowedMovementTypes = Object.values(StockMovementType);

    if (
      movementType &&
      !allowedMovementTypes.includes(movementType as StockMovementType)
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid stock movement type.",
        },
        { status: 400 }
      );
    }

    // Validate direction
    const allowedDirections = Object.values(MovementDirection);

    if (
      direction &&
      !allowedDirections.includes(direction as MovementDirection)
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Direction must be IN or OUT.",
        },
        { status: 400 }
      );
    }

    // Validate dates
    const fromDate = from ? new Date(from) : null;
    const toDate = to ? new Date(to) : null;

    if (
      (from && Number.isNaN(fromDate!.getTime())) ||
      (to && Number.isNaN(toDate!.getTime()))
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
          message: "From date cannot be after To date.",
        },
        { status: 400 }
      );
    }

    // Build filter
    const where: Prisma.StockMovementWhereInput = {
      productId: id,
      ...(movementType
        ? { movementType: movementType as StockMovementType }
        : {}),
      ...(direction
        ? { direction: direction as MovementDirection }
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

    // Fetch history and summary
    const [movements, total, summary, posted] = await Promise.all([
      prisma.stockMovement.findMany({
        where: { ...where, warehouseId: "default-warehouse" },
        include: {
          ...correctionLinks,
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

      prisma.stockMovement.count({ where: { ...where, warehouseId: "default-warehouse" } }),

      prisma.stockMovement.aggregate({
        where: { ...where, warehouseId: "default-warehouse" },
        _sum: {
          quantity: true,
        },
        _count: {
          id: true,
        },
      }),
      prisma.stockMovement.groupBy({
        by: ["direction", "referenceType"],
        where: { ...where, warehouseId: "default-warehouse", originalCorrection: null, reversalCorrection: null },
        _sum: { quantity: true },
      }),
    ]);

    return NextResponse.json({
      success: true,
      message: "Product history retrieved successfully.",
      data: {
        product,
        summary: {
          totalIn: businessTotals(posted).IN,
          totalOut: businessTotals(posted).OUT,
          totalMovements: summary._count.id,
          totalMovementQuantity: summary._sum.quantity ?? 0,
          currentStock: product.inventory?.currentQuantity ?? 0,
        },
        history: movements.map(describeMovement),
      },
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("PRODUCT HISTORY ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to retrieve product history.",
      },
      { status: 500 }
    );
  }
}
