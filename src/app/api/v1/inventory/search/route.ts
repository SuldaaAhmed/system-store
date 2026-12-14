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
    const stockStatus = searchParams.get("stockStatus");

    const allowedStatuses = [
      "IN_STOCK",
      "LOW_STOCK",
      "OUT_OF_STOCK",
    ];

    if (
      stockStatus &&
      !allowedStatuses.includes(stockStatus)
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid stock status.",
        },
        { status: 400 }
      );
    }

    const inventory = await prisma.inventory.findMany({
      where: { warehouseId: "default-warehouse",
        product: {
          status: "ACTIVE",
          ...(search
            ? {
                OR: [
                  {
                    name: {
                      contains: search,
                      mode: "insensitive",
                    },
                  },
                  {
                    category: {
                      name: {
                        contains: search,
                        mode: "insensitive",
                      },
                    },
                  },
                ],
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
        product: {
          name: "asc",
        },
      },
    });

    const filteredInventory = inventory.filter((item) => {
      const quantity = item.currentQuantity;
      const minimumStock = item.product.minimumStock;

      let status:
        | "IN_STOCK"
        | "LOW_STOCK"
        | "OUT_OF_STOCK";

      if (quantity <= 0) {
        status = "OUT_OF_STOCK";
      } else if (quantity <= minimumStock) {
        status = "LOW_STOCK";
      } else {
        status = "IN_STOCK";
      }

      return !stockStatus || status === stockStatus;
    });

    const total = filteredInventory.length;

    const data = filteredInventory
      .slice((page - 1) * limit, page * limit)
      .map((item) => {
        const quantity = item.currentQuantity;
        const minimumStock = item.product.minimumStock;

        let status:
          | "IN_STOCK"
          | "LOW_STOCK"
          | "OUT_OF_STOCK";

        if (quantity <= 0) {
          status = "OUT_OF_STOCK";
        } else if (quantity <= minimumStock) {
          status = "LOW_STOCK";
        } else {
          status = "IN_STOCK";
        }

        return {
          id: item.id,
          productId: item.productId,
          productName: item.product.name,
          category: item.product.category,
          unit: item.product.unit,
          currentQuantity: quantity,
          minimumStock,
          stockStatus: status,
          updatedAt: item.updatedAt,
        };
      });

    return NextResponse.json(
      {
        success: true,
        message: "Inventory search completed successfully.",
        data,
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
    console.error("INVENTORY SEARCH ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to search inventory.",
      },
      { status: 500 }
    );
  }
}