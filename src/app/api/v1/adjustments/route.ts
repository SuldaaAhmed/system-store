import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permission-guard";

type AdjustmentDirection = "INCREASE" | "DECREASE";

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

export async function GET(request: NextRequest) {
  try {
    const auth = await requirePermission(request, "adjustments.read");

    if (auth.response) return auth.response;

    const { searchParams } = new URL(request.url);

    const search = searchParams.get("search")?.trim();
    const status = searchParams.get("status");
    const direction = searchParams.get("direction");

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

    const where: any = {};

    const reason = searchParams.get("reason")?.trim();
    if (reason) where.reason = reason;
    for (const key of ["startDate", "endDate"]) {
      const value = searchParams.get(key);
      if (!value) continue;
      const date = new Date(value);
      if (Number.isNaN(date.getTime())) return NextResponse.json({ success: false, message: "Invalid date." }, { status: 400 });
      if (key === "endDate" && value.length === 10) date.setUTCHours(23, 59, 59, 999);
      where.createdAt ??= {};
      where.createdAt[key === "startDate" ? "gte" : "lte"] = date;
    }
    if (search) {
      where.OR = [
        { items: { some: { product: { name: { contains: search, mode: "insensitive" } } } } },
        { referenceNumber: { contains: search, mode: "insensitive" } },
        { reason: { contains: search, mode: "insensitive" } },
      ];
    }

    if (
      status &&
      ["DRAFT", "APPROVED", "CANCELLED"].includes(status)
    ) {
      where.status = status;
    }

    if (direction && ["INCREASE", "DECREASE"].includes(direction)) {
      where.direction = direction;
    }

    const [adjustments, total] = await Promise.all([
      prisma.adjustment.findMany({
        where,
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
          items: { include: { product: { select: { id: true, name: true, unit: true } } } },
          _count: {
            select: {
              items: true,
            },
          },
        },
        orderBy: {
          createdAt: "desc",
        },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.adjustment.count({ where }),
    ]);

    return NextResponse.json({
      success: true,
      data: adjustments,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("GET adjustments error:", error);

    return NextResponse.json(
      { success: false, message: "Failed to retrieve adjustments." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requirePermission(request, "adjustments.create");

    if (auth.response) return auth.response;

    const body = await request.json();

    const direction = body.direction as AdjustmentDirection;
    const reason = body.reason?.trim();
    const note = body.note?.trim() || null;
    const items = body.items as AdjustmentItemInput[];

    if (!["INCREASE", "DECREASE"].includes(direction)) {
      return NextResponse.json(
        { success: false, message: "Direction must be INCREASE or DECREASE." },
        { status: 400 }
      );
    }

    if (!reason) {
      return NextResponse.json(
        { success: false, message: "Adjustment reason is required." },
        { status: 400 }
      );
    }

    const itemsError = validateItems(items);

    if (itemsError) {
      return NextResponse.json(
        { success: false, message: itemsError },
        { status: 400 }
      );
    }

    const products = await prisma.product.findMany({
      where: {
        id: { in: items.map((item) => item.productId) },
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

    const referenceNumber =
      `ADJ-${Date.now()}-${randomUUID().slice(0, 8).toUpperCase()}`;

    const adjustment = await prisma.$transaction(async (tx) => {
      const created = await tx.adjustment.create({
        data: {
          referenceNumber,
          direction,
          status: "DRAFT",
          reason,
          note,
          createdById: auth.user.id,
          items: {
            create: items.map((item) => ({
              productId: item.productId,
              quantity: item.quantity,
              note: item.note?.trim() || null,
            })),
          },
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
          action: "CREATE",
          module: "ADJUSTMENT",
          description: `Created stock adjustment ${referenceNumber}`,
          referenceType: "ADJUSTMENT",
          referenceId: created.id,
          newData: {
            direction,
            reason,
            note,
            items,
          },
          ipAddress:
            request.headers.get("x-forwarded-for") || null,
          userAgent: request.headers.get("user-agent") || null,
        },
      });

      return created;
    });

    return NextResponse.json(
      {
        success: true,
        message: "Stock adjustment draft created successfully.",
        data: adjustment,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST adjustment error:", error);

    return NextResponse.json(
      { success: false, message: "Failed to create stock adjustment." },
      { status: 500 }
    );
  }
}