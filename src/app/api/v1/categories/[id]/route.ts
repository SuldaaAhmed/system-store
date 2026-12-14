import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permission-guard";

type RouteContext = {
  params: Promise<{ id: string }>;
};

// ==========================================
// GET SINGLE CATEGORY
// ==========================================

export async function GET(
  request: NextRequest,
  { params }: RouteContext
) {
  try {
    const auth = await requirePermission(request, "categories.read");

    if (auth.response) return auth.response;

    const { id } = await params;

    const category = await prisma.category.findUnique({
      where: { id },
      include: {
        products: {
          select: {
            id: true,
            name: true,
            unit: true,
            minimumStock: true,
            status: true,
            createdAt: true,
            inventory: {
              select: {
                currentQuantity: true,
              },
            },
          },
          orderBy: {
            createdAt: "desc",
          },
        },
        _count: {
          select: {
            products: true,
          },
        },
      },
    });

    if (!category) {
      return NextResponse.json(
        {
          success: false,
          message: "Category not found.",
        },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Category retrieved successfully.",
      data: {
        id: category.id,
        name: category.name,
        status: category.status,
        totalProducts: category._count.products,
        createdAt: category.createdAt,
        updatedAt: category.updatedAt,
        products: category.products,
      },
    });
  } catch (error) {
    console.error("GET CATEGORY ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to retrieve category.",
      },
      { status: 500 }
    );
  }
}

// ==========================================
// UPDATE CATEGORY
// ==========================================

export async function PATCH(
  request: NextRequest,
  { params }: RouteContext
) {
  try {
    const auth = await requirePermission(request, "categories.update");

    if (auth.response) return auth.response;

    const { id } = await params;
    const body = await request.json();

    const existingCategory = await prisma.category.findUnique({
      where: { id },
      select: { id: true },
    });

    if (!existingCategory) {
      return NextResponse.json(
        {
          success: false,
          message: "Category not found.",
        },
        { status: 404 }
      );
    }

    const data: {
      name?: string;
      status?: "ACTIVE" | "INACTIVE";
    } = {};

    if (body.name !== undefined) {
      if (
        typeof body.name !== "string" ||
        !body.name.trim() ||
        body.name.trim().length > 100
      ) {
        return NextResponse.json(
          {
            success: false,
            message: "Category name is required and must not exceed 100 characters.",
          },
          { status: 400 }
        );
      }

      const name = body.name.trim();

      const duplicate = await prisma.category.findFirst({
        where: {
          name: {
            equals: name,
            mode: "insensitive",
          },
          NOT: { id },
        },
        select: { id: true },
      });

      if (duplicate) {
        return NextResponse.json(
          {
            success: false,
            message: "Another category already uses this name.",
          },
          { status: 409 }
        );
      }

      data.name = name;
    }

    if (body.status !== undefined) {
      if (!["ACTIVE", "INACTIVE"].includes(body.status)) {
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

    if (Object.keys(data).length === 0) {
      return NextResponse.json(
        {
          success: false,
          message: "No valid fields provided for update.",
        },
        { status: 400 }
      );
    }

    const updatedCategory = await prisma.category.update({
      where: { id },
      data,
      include: {
        _count: {
          select: {
            products: true,
          },
        },
      },
    });

    return NextResponse.json({
      success: true,
      message: "Category updated successfully.",
      data: {
        id: updatedCategory.id,
        name: updatedCategory.name,
        status: updatedCategory.status,
        totalProducts: updatedCategory._count.products,
        createdAt: updatedCategory.createdAt,
        updatedAt: updatedCategory.updatedAt,
      },
    });
  } catch (error) {
    console.error("UPDATE CATEGORY ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to update category.",
      },
      { status: 500 }
    );
  }
}

// ==========================================
// DELETE CATEGORY (SOFT DELETE)
// ==========================================

export async function DELETE(
  request: NextRequest,
  { params }: RouteContext
) {
  try {
    const auth = await requirePermission(request, "categories.delete");

    if (auth.response) return auth.response;

    const { id } = await params;

    const category = await prisma.category.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        status: true,
        _count: {
          select: {
            products: true,
          },
        },
      },
    });

    if (!category) {
      return NextResponse.json(
        {
          success: false,
          message: "Category not found.",
        },
        { status: 404 }
      );
    }

    if (category.status === "INACTIVE") {
      return NextResponse.json(
        {
          success: false,
          message: "Category is already inactive.",
        },
        { status: 400 }
      );
    }

    if (category._count.products > 0) {
      return NextResponse.json(
        {
          success: false,
          message: "This category has products. Move its products to another category before deactivating it.",
          totalProducts: category._count.products,
        },
        { status: 409 }
      );
    }

    const updatedCategory = await prisma.category.update({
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
      message: "Category deactivated successfully.",
      data: updatedCategory,
    });
  } catch (error) {
    console.error("DELETE CATEGORY ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to deactivate category.",
      },
      { status: 500 }
    );
  }
}