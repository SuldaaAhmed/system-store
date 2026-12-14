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

    const where = {
      currentQuantity: {
        lte: 0,
      },
      product: {
        status: "ACTIVE" as const,
        ...(search
          ? {
              name: {
                contains: search,
                mode: "insensitive" as const,
              },
            }
          : {}),
        ...(categoryId ? { categoryId } : {}),
      },
    };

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

      prisma.inventory.count({
        where: { ...where, warehouseId: "default-warehouse" },
      }),
    ]);

    const data = inventory.map((item) => ({
      id: item.id,
      productId: item.productId,
      productName: item.product.name,
      category: item.product.category,
      unit: item.product.unit,
      currentQuantity: item.currentQuantity,
      minimumStock: item.product.minimumStock,
      shortageQuantity: item.product.minimumStock,
      stockStatus: "OUT_OF_STOCK",
      productStatus: item.product.status,
      updatedAt: item.updatedAt,
    }));

    return NextResponse.json(
      {
        success: true,
        message: "Out of stock products retrieved successfully.",
        data,
        summary: {
          totalOutOfStockProducts: total,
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
    console.error("GET OUT OF STOCK ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to retrieve out of stock products.",
      },
      { status: 500 }
    );
  }
}