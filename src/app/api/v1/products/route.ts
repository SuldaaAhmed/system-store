import { Prisma } from "@prisma/client";
import { getManyStockBalances } from "@/services/stock-calculation.service";

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permission-guard";

// ==========================================
// GET ALL PRODUCTS
// ==========================================

export async function GET(request: NextRequest) {
  try {
    const auth = await requirePermission(request, "products.read");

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
    const status = searchParams.get("status");

    if (status && !["ACTIVE", "INACTIVE"].includes(status)) {
      return NextResponse.json(
        { success: false, message: "Invalid product status." },
        { status: 400 }
      );
    }

    const categoryId = searchParams.get("categoryId")?.trim();
    const stockStatus = searchParams.get("stockStatus");
    const where: Prisma.ProductWhereInput = {
      ...(categoryId ? { categoryId } : {}),
      ...(search
        ? {
            name: {
              contains: search,
              mode: "insensitive" as const,
            },
          }
        : {}),
      ...(status ? { status: status as "ACTIVE" | "INACTIVE" } : {}),
    };

    if (stockStatus) {
      if (!["low_stock", "in_stock", "out_of_stock"].includes(stockStatus)) {
        return NextResponse.json({ success: false, message: "Invalid stock filter." }, { status: 400 });
      }
      const condition = stockStatus === "out_of_stock" ? Prisma.sql`COALESCE(i."currentQuantity", 0) <= 0`
        : stockStatus === "low_stock" ? Prisma.sql`i."currentQuantity" BETWEEN 1 AND p."minimumStock"`
        : Prisma.sql`i."currentQuantity" > p."minimumStock"`;
      const matches = await prisma.$queryRaw<{ id: string }[]>`
        SELECT p.id FROM products p LEFT JOIN inventory i ON i."defaultProductId" = p.id WHERE ${condition}`;
      where.id = { in: matches.map(row => row.id) };
    }

    const [products, total] = await Promise.all([
      prisma.product.findMany({
        where,
        include: {
          category: {
            select: {
              id: true,
              name: true,
            },
          },
          inventory: {
            select: {
              id: true,
              currentQuantity: true,
            },
          },
          _count: {
            select: {
              stockMovements: true,
            },
          },
        },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        skip: (page - 1) * limit,
        take: limit,
      }),

      prisma.product.count({ where }),
    ]);

    const balances = await getManyStockBalances(products.map(product => product.id));
    const available = new Map(balances.map(row => [row.productId, row.availableQuantity]));
    return NextResponse.json({
      success: true,
      message: "Products retrieved successfully.",
      data: products.map(product => ({ ...product, availableQuantity: available.get(product.id) ?? 0 })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("GET PRODUCTS ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to retrieve products.",
      },
      { status: 500 }
    );
  }
}

// ==========================================
// CREATE PRODUCT
// ==========================================

export async function POST(request: NextRequest) {
  try {
    const auth = await requirePermission(request, "products.create");

    if (auth.response) return auth.response;

    const body = await request.json();

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json(
        { success: false, message: "Invalid request body." },
        { status: 400 }
      );
    }

    const name =
      typeof body.name === "string" ? body.name.trim() : "";

    const categoryId =
      typeof body.categoryId === "string"
        ? body.categoryId.trim() || null
        : null;

    const unit =
      typeof body.unit === "string" && body.unit.trim()
        ? body.unit.trim()
        : "Piece";

    const minimumStock =
      body.minimumStock === undefined
        ? (await prisma.storeSettings.findUnique({ where: { id: "default" }, select: { defaultMinimumStock: true } }))?.defaultMinimumStock ?? 5
        : body.minimumStock;

    if (!name) {
      return NextResponse.json(
        {
          success: false,
          message: "Product name is required.",
        },
        { status: 400 }
      );
    }

    if (
      !Number.isInteger(minimumStock) ||
      minimumStock < 0
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Minimum stock must be a non-negative integer.",
        },
        { status: 400 }
      );
    }

    if (name.length > 160 || unit.length > 40) {
      return NextResponse.json(
        {
          success: false,
          message: "Product name or unit is too long.",
        },
        { status: 400 }
      );
    }

    // Check category only when categoryId is provided
    if (categoryId) {
      const category = await prisma.category.findUnique({
        where: { id: categoryId },
        select: {
          id: true,
          status: true,
        },
      });

      if (!category || category.status !== "ACTIVE") {
        return NextResponse.json(
          {
            success: false,
            message: "Category does not exist or is inactive.",
          },
          { status: 400 }
        );
      }
    }

    // Check duplicate product name
    const existingProduct = await prisma.product.findFirst({
      where: {
        name: {
          equals: name,
          mode: "insensitive",
        },
      },
      select: { id: true },
    });

    if (existingProduct) {
      return NextResponse.json(
        {
          success: false,
          message: "A product with this name already exists.",
        },
        { status: 409 }
      );
    }

    const product = await prisma.product.create({
      data: {
        name,
        categoryId,
        unit,
        minimumStock,
        sellingPrice: body.sellingPrice === undefined
          ? null
          : body.sellingPrice,
        imageUrl: body.imageUrl === undefined
          ? null
          : body.imageUrl,
        status: "ACTIVE",
        warehouseInventory: {
          create: {
            currentQuantity: 0,
          },
        },
      },
      include: {
        category: {
          select: {
            id: true,
            name: true,
          },
        },
        inventory: {
          select: {
            id: true,
            currentQuantity: true,
          },
        },
      },
    });

    return NextResponse.json(
      {
        success: true,
        message: "Product created successfully.",
        data: product,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("CREATE PRODUCT ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to create product.",
      },
      { status: 500 }
    );
  }
}
