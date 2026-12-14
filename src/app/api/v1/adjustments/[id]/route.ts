import { stockConflict } from "@/services/stock-request";

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permission-guard";

type AdjustmentItemInput = {
  productId: string;
  quantity: number;
  note?: string;
};

function validateItems(items: AdjustmentItemInput[]) {
  if (!Array.isArray(items) || items.length === 0) {
    return "At least one product is required.";
  }

  const productIds = new Set<string>();

  for (const item of items) {
    if (!item.productId || typeof item.productId !== "string") {
      return "Every item must have a valid productId.";
    }

    if (!Number.isInteger(item.quantity) || item.quantity <= 0) {
      return "Quantity must be a positive integer.";
    }

    if (productIds.has(item.productId)) {
      return "Duplicate products are not allowed.";
    }

    productIds.add(item.productId);
  }

  return null;
}

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function GET(
  request: NextRequest,
  context: RouteContext
) {
  try {
    const auth = await requirePermission(request, "adjustments.read");

    if (auth.response) return auth.response;

    const { id } = await context.params;

    const adjustment = await prisma.adjustment.findUnique({
      where: { id },
      include: {
        createdBy: {
          select: {
            id: true,
            name: true,
          },
        },
        approvedBy: {
          select: {
            id: true,
            name: true,
          },
        },
        items: {
          include: {
            product: {
              select: {
                id: true,
                name: true,
                unit: true,
                inventory: {
                  select: {
                    currentQuantity: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!adjustment) {
      return NextResponse.json(
        { success: false, message: "Adjustment not found." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      data: adjustment,
    });
  } catch (error) {
    console.error("GET adjustment detail error:", error);

    return NextResponse.json(
      { success: false, message: "Failed to retrieve adjustment." },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: NextRequest,
  context: RouteContext
) {
  try {
    const auth = await requirePermission(request, "adjustments.update");

    if (auth.response) return auth.response;

    const { id } = await context.params;
    const body = await request.json();

    const existing = await prisma.adjustment.findUnique({
      where: { id },
      include: {
        items: true,
      },
    });

    if (!existing) {
      return NextResponse.json(
        { success: false, message: "Adjustment not found." },
        { status: 404 }
      );
    }

    if (existing.status !== "DRAFT") {
      return NextResponse.json(
        {
          success: false,
          message: "Only draft adjustments can be updated.",
        },
        { status: 409 }
      );
    }

    if (body.status !== undefined) {
      if (body.status !== "CANCELLED" || Object.keys(body).some(k => !["status", "updatedAt"].includes(k))) {
        return NextResponse.json({ success: false, message: "Only draft cancellation is supported here." }, { status: 400 });
      }
      if (body.updatedAt !== existing.updatedAt.toISOString()) {
        return NextResponse.json({ success: false, message: "Draft changed. Reload before cancelling." }, { status: 409 });
      }
      const cancelled = await prisma.$transaction(async tx => {
        const row = await tx.adjustment.update({
          where: { id, status: "DRAFT", updatedAt: existing.updatedAt },
          data: { status: "CANCELLED" },
        });
        await tx.activityLog.create({ data: {
          userId: auth.user.id, module: "ADJUSTMENT", action: "CANCEL",
          description: "Cancelled draft " + existing.referenceNumber,
          referenceId: id, referenceType: "ADJUSTMENT",
          oldData: { status: "DRAFT" }, newData: { status: "CANCELLED" },
        } });
        return row;
      });
      return NextResponse.json({ success: true, data: cancelled });
    }
    if (body.updatedAt !== undefined && body.updatedAt !== existing.updatedAt.toISOString()) {
      return NextResponse.json({ success: false, message: "Draft changed. Reload before editing." }, { status: 409 });
    }
    const direction =
      body.direction === undefined
        ? existing.direction
        : body.direction;

    if (!["INCREASE", "DECREASE"].includes(direction)) {
      return NextResponse.json(
        { success: false, message: "Invalid adjustment direction." },
        { status: 400 }
      );
    }

    const reason =
      body.reason === undefined
        ? existing.reason
        : body.reason?.trim();

    if (!reason) {
      return NextResponse.json(
        { success: false, message: "Adjustment reason is required." },
        { status: 400 }
      );
    }

    const note =
      body.note === undefined
        ? existing.note
        : body.note?.trim() || null;

    let items: AdjustmentItemInput[] | undefined;

    if (body.items !== undefined) {
      if (!Array.isArray(body.items)) {
        return NextResponse.json(
          {
            success: false,
            message: "Items must be an array.",
          },
          { status: 400 }
        );
      }

      items = body.items as AdjustmentItemInput[];

      const itemsError = validateItems(items);

      if (itemsError) {
        return NextResponse.json(
          {
            success: false,
            message: itemsError,
          },
          { status: 400 }
        );
      }

      const products = await prisma.product.findMany({
        where: {
          id: {
            in: items.map((item) => item.productId),
          },
          status: "ACTIVE",
        },
        select: {
          id: true,
        },
      });

      if (products.length !== items.length) {
        return NextResponse.json(
          {
            success: false,
            message: "One or more products do not exist or are inactive.",
          },
          { status: 400 }
        );
      }
    }

    const updated = await prisma.$transaction(async (tx) => {
      const result = await tx.adjustment.update({
        where: { id, status: "DRAFT", updatedAt: existing.updatedAt },
        data: {
          direction,
          reason,
          note,
          ...(items !== undefined
            ? {
                items: {
                  deleteMany: {},
                  create: items.map((item) => ({
                    productId: item.productId,
                    quantity: item.quantity,
                    note: item.note?.trim() || null,
                  })),
                },
              }
            : {}),
        },
        include: {
          items: {
            include: {
              product: {
                select: {
                  id: true,
                  name: true,
                  unit: true,
                },
              },
            },
          },
        },
      });

      await tx.activityLog.create({
        data: {
          userId: auth.user.id,
          action: "UPDATE",
          module: "ADJUSTMENT",
          description: `Updated stock adjustment ${existing.referenceNumber}`,
          referenceType: "ADJUSTMENT",
          referenceId: id,
          oldData: {
            direction: existing.direction,
            reason: existing.reason,
            note: existing.note,
            items: existing.items,
          },
          newData: {
            direction,
            reason,
            note,
            items: items ?? existing.items,
          },
          ipAddress:
            request.headers.get("x-forwarded-for") || null,
          userAgent: request.headers.get("user-agent") || null,
        },
      });

      return result;
    }, { isolationLevel: "Serializable" });

    return NextResponse.json({
      success: true,
      message: "Adjustment updated successfully.",
      data: updated,
    });
  } catch (error) {
    const conflict = stockConflict(error);
    if (conflict) return conflict;
    if (error && typeof error === "object" && "code" in error && error.code === "P2025") {
      return NextResponse.json({ success: false, message: "Record changed. Reload before editing." }, { status: 409 });
    }
    console.error("PATCH adjustment error:", error);

    return NextResponse.json(
      { success: false, message: "Failed to update adjustment." },
      { status: 500 }
    );
  }
}
