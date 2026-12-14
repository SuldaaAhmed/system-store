
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permission-guard";
import { Prisma } from "@prisma/client";

type RouteContext = {
  params: Promise<{ id: string }>;
};

// ==========================================
// GET SINGLE PRODUCT
// ==========================================

export async function GET(
  request: NextRequest,
  { params }: RouteContext
) {
  try {
    const auth = await requirePermission(request, "products.read");

    if (auth.response) return auth.response;

    const { id } = await params;

    const product = await prisma.product.findUnique({
      where: { id },
      include: {
        category: {
          select: {
            id: true,
            name: true,
            status: true,
          },
        },
        inventory: true,
        _count: {
          select: {
            stockMovements: true,
            stockInItems: true,
            stockOutItems: true,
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

    return NextResponse.json({
      success: true,
      data: product,
    });
  } catch (error) {
    console.error("GET PRODUCT ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to retrieve product.",
      },
      { status: 500 }
    );
  }
}

// ==========================================
// UPDATE PRODUCT
// ==========================================

export async function PATCH(
  request: NextRequest,
  { params }: RouteContext
) {
  try {
    const auth = await requirePermission(request, "products.update");

    if (auth.response) return auth.response;

    const { id } = await params;
    const body = await request.json();

    if (
      typeof body !== "object" ||
      body === null ||
      Array.isArray(body)
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid request body.",
        },
        { status: 400 }
      );
    }

    const existingProduct = await prisma.product.findUnique({
      where: { id },
    });

    if (!existingProduct) {
      return NextResponse.json(
        {
          success: false,
          message: "Product not found.",
        },
        { status: 404 }
      );
    }

    const data: {
      name?: string;
      categoryId?: string | null;
      unit?: string;
      minimumStock?: number;
      status?: "ACTIVE" | "INACTIVE";
      sellingPrice?: number | null;
      imageUrl?: string | null;
    } = {};

    // ==========================================
    // NAME VALIDATION
    // ==========================================

    if (body.name !== undefined) {
      if (
        typeof body.name !== "string" ||
        body.name.trim().length === 0 ||
        body.name.trim().length > 150
      ) {
        return NextResponse.json(
          {
            success: false,
            message: "Product name is required and must not exceed 150 characters.",
          },
          { status: 400 }
        );
      }

      const name = body.name.trim();

      const duplicateProduct = await prisma.product.findFirst({
        where: {
          name: {
            equals: name,
            mode: "insensitive",
          },
          NOT: {
            id,
          },
        },
      });

      if (duplicateProduct) {
        return NextResponse.json(
          {
            success: false,
            message: "A product with this name already exists.",
          },
          { status: 409 }
        );
      }

      data.name = name;
    }

    // ==========================================
    // CATEGORY VALIDATION (OPTIONAL)
    // ==========================================

    if (body.categoryId !== undefined) {
      if (body.categoryId === null || body.categoryId === "") {
        data.categoryId = null;
      } else if (
        typeof body.categoryId === "string" &&
        body.categoryId.trim().length > 0
      ) {
        const category = await prisma.category.findFirst({
          where: {
            id: body.categoryId.trim(),
            status: "ACTIVE",
          },
        });

        if (!category) {
          return NextResponse.json(
            {
              success: false,
              message: "Active category not found.",
            },
            { status: 400 }
          );
        }

        data.categoryId = category.id;
      } else {
        return NextResponse.json(
          {
            success: false,
            message: "Invalid categoryId.",
          },
          { status: 400 }
        );
      }
    }

    // ==========================================
    // UNIT VALIDATION
    // ==========================================

    if (body.unit !== undefined) {
      if (
        typeof body.unit !== "string" ||
        body.unit.trim().length === 0 ||
        body.unit.trim().length > 50
      ) {
        return NextResponse.json(
          {
            success: false,
            message: "Unit is required and must not exceed 50 characters.",
          },
          { status: 400 }
        );
      }

      data.unit = body.unit.trim();
    }

    // ==========================================
    // MINIMUM STOCK VALIDATION
    // ==========================================

    if (body.minimumStock !== undefined) {
      if (
        typeof body.minimumStock !== "number" ||
        !Number.isInteger(body.minimumStock) ||
        body.minimumStock < 0
      ) {
        return NextResponse.json(
          {
            success: false,
            message: "minimumStock must be a non-negative integer.",
          },
          { status: 400 }
        );
      }

      data.minimumStock = body.minimumStock;
    }

    // ==========================================
    // SELLING PRICE VALIDATION (OPTIONAL)
    // ==========================================

    if (body.sellingPrice !== undefined) {
      if (body.sellingPrice === null) {
        data.sellingPrice = null;
      } else if (
        typeof body.sellingPrice === "number" &&
        Number.isFinite(body.sellingPrice) &&
        body.sellingPrice >= 0
      ) {
        data.sellingPrice = body.sellingPrice;
      } else {
        return NextResponse.json(
          {
            success: false,
            message: "sellingPrice must be a valid non-negative number.",
          },
          { status: 400 }
        );
      }
    }

    // ==========================================
    // IMAGE URL VALIDATION (OPTIONAL)
    // ==========================================

    if (body.imageUrl !== undefined) {
      if (body.imageUrl === null || body.imageUrl === "") {
        data.imageUrl = null;
      } else if (
        typeof body.imageUrl === "string" &&
        body.imageUrl.trim().length > 0 &&
        body.imageUrl.trim().length <= 2048
      ) {
        data.imageUrl = body.imageUrl.trim();
      } else {
        return NextResponse.json(
          {
            success: false,
            message: "Invalid image URL.",
          },
          { status: 400 }
        );
      }
    }

    // ==========================================
    // STATUS VALIDATION
    // ==========================================

    if (body.status !== undefined) {
      if (
        body.status !== "ACTIVE" &&
        body.status !== "INACTIVE"
      ) {
        return NextResponse.json(
          {
            success: false,
            message: "Status must be ACTIVE or INACTIVE.",
          },
          { status: 400 }
        );
      }

      data.status = body.status;
    }

    // ==========================================
    // UPDATE PRODUCT
    // ==========================================

    if (Object.keys(data).length === 0) {
      return NextResponse.json(
        {
          success: false,
          message: "No valid fields provided for update.",
        },
        { status: 400 }
      );
    }

    const updatedProduct = await prisma.product.update({
      where: { id },
      data,
      include: {
        category: {
          select: {
            id: true,
            name: true,
            status: true,
          },
        },
        inventory: true,
      },
    });

    return NextResponse.json({
      success: true,
      message: "Product updated successfully.",
      data: updatedProduct,
    });
  } catch (error) {
    console.error("UPDATE PRODUCT ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to update product.",
      },
      { status: 500 }
    );
  }
}

// ==========================================
// DELETE PRODUCT (SOFT DELETE)
// ==========================================

export async function DELETE(
  request: NextRequest,
  { params }: RouteContext
) {
  try {
    const auth = await requirePermission(request, "products.delete");

    if (auth.response) return auth.response;

    const { id } = await params;

    const product = await prisma.product.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        status: true,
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

    if (product.status === "INACTIVE") {
      return NextResponse.json(
        {
          success: false,
          message: "Product is already inactive.",
        },
        { status: 400 }
      );
    }

    const deletedProduct = await prisma.product.update({
      where: { id },
      data: {
        status: "INACTIVE",
      },
      select: {
        id: true,
        name: true,
        status: true,
        updatedAt: true,
      },
    });

    return NextResponse.json({
      success: true,
      message: "Product deactivated successfully.",
      data: deletedProduct,
    });
  } catch (error) {
    console.error("DELETE PRODUCT ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to deactivate product.",
      },
      { status: 500 }
    );
  }
}
