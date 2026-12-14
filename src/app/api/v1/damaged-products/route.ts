import { shortageSnapshot } from "@/services/reservation-shortages";
import { stockConflict } from "@/services/stock-request";
import { warehouseScope } from "@/modules/stock-out/transfer.service";
import { createDamageRecord } from "@/modules/damaged-products/damaged-product.service";
import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permission-guard";

export async function GET(request: NextRequest) {
  try {
    const auth = await requirePermission(
      request,
      "damaged_products.read"
    );

    if (auth.response) return auth.response;

    const { searchParams } = new URL(request.url);

    const search = searchParams.get("search")?.trim();
    const productId = searchParams.get("productId");
    const startDate = searchParams.get("startDate");
    const endDate = searchParams.get("endDate");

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

    const where: any = { AND: [{ OR: [{ transferReceiptItemId: null }, { warehouse: warehouseScope(auth.user) }] }] };

    const cause = searchParams.get("cause")?.trim();
    if (cause) where.reason = { equals: cause, mode: "insensitive" };

    if (search) {
      where.OR = [
        {
          referenceNumber: {
            contains: search,
            mode: "insensitive",
          },
        },
        {
          reason: {
            contains: search,
            mode: "insensitive",
          },
        },
        {
          product: {
            name: {
              contains: search,
              mode: "insensitive",
            },
          },
        },
      ];
    }

    if (productId) {
      where.productId = productId;
    }

    if (startDate || endDate) {
      where.damagedAt = {};

      if (startDate) {
        const date = new Date(startDate);

        if (Number.isNaN(date.getTime())) {
          return NextResponse.json(
            { success: false, message: "Invalid startDate." },
            { status: 400 }
          );
        }

        where.damagedAt.gte = date;
      }

      if (endDate) {
        const date = new Date(endDate);

        if (Number.isNaN(date.getTime())) {
          return NextResponse.json(
            { success: false, message: "Invalid endDate." },
            { status: 400 }
          );
        }

        date.setHours(23, 59, 59, 999);
        where.damagedAt.lte = date;
      }
    }

    const [records, total] = await Promise.all([
      prisma.damagedProduct.findMany({
        where,
        include: {
          warehouse: { select: { id: true, name: true } },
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
          recordedBy: {
            select: {
              id: true,
              name: true,
              username: true,
            },
          },
        },
        orderBy: {
          damagedAt: "desc",
        },
        skip: (page - 1) * limit,
        take: limit,
      }),

      prisma.damagedProduct.count({ where }),
    ]);

    return NextResponse.json({
      success: true,
      data: records,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("GET damaged products error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to retrieve damaged products.",
      },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requirePermission(
      request,
      "damaged_products.create"
    );

    if (auth.response) return auth.response;

    const body = await request.json();

    const productId =
      typeof body.productId === "string"
        ? body.productId.trim()
        : "";

    const quantity = Number(body.quantity);

    const reason =
      typeof body.reason === "string"
        ? body.reason.trim()
        : "";

    const note =
      typeof body.note === "string"
        ? body.note.trim() || null
        : null;

    const damagedAt =
      body.damagedAt === undefined
        ? new Date()
        : new Date(body.damagedAt);

    if (!productId) {
      return NextResponse.json(
        { success: false, message: "Product is required." },
        { status: 400 }
      );
    }

    if (!Number.isInteger(quantity) || quantity <= 0) {
      return NextResponse.json(
        {
          success: false,
          message: "Quantity must be a positive integer.",
        },
        { status: 400 }
      );
    }

    if (!reason) {
      return NextResponse.json(
        {
          success: false,
          message: "Damage reason is required.",
        },
        { status: 400 }
      );
    }

    if (Number.isNaN(damagedAt.getTime())) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid damagedAt date.",
        },
        { status: 400 }
      );
    }

    const referenceNumber =
      `DMG-${Date.now()}-${randomUUID()
        .slice(0, 8)
        .toUpperCase()}`;

    const result = await prisma.$transaction(async (tx) => {
      // 1. Hubi in product-ku jiro oo ACTIVE yahay.
      const product = await tx.product.findFirst({
        where: {
          id: productId,
          status: "ACTIVE",
        },
        select: {
          id: true,
          name: true,
          unit: true,
        },
      });

      if (!product) {
        throw new Error("PRODUCT_NOT_FOUND");
      }

      // 2. Hubi inventory-ga.
      const inventory = await tx.inventory.findUnique({
        where: { productId_warehouseId: { productId, warehouseId: "default-warehouse" } },
        select: {
          currentQuantity: true,
        },
      });

      if (!inventory) {
        throw new Error("INVENTORY_NOT_FOUND");
      }

      // 3. Hubi in stock-gu ku filan yahay, kadibna ka jar.
      const deduction = await tx.inventory.updateMany({
        where: { warehouseId: "default-warehouse",
          productId,
          currentQuantity: {
            gte: quantity,
          },
        },
        data: {
          currentQuantity: {
            decrement: quantity,
          },
        },
      });

      if (deduction.count === 0) {
        throw new Error("INSUFFICIENT_STOCK");
      }

      const stockBefore = inventory.currentQuantity;
      const stockAfter = stockBefore - quantity;

      // 4. Samee Damaged Product record.
      const damagedRecord = await createDamageRecord({
        referenceNumber,
        productId,
        quantity,
        reason,
        damagedAt,
        recordedById: auth.user.id,
        note,
      }, tx);

      // 5. Diiwaangeli Stock Movement.
      await tx.stockMovement.create({
        data: {
          productId,
          movementType: "DAMAGED_OUT",
          direction: "OUT",
          quantity,
          stockBefore,
          stockAfter,
          referenceType: "DAMAGED_PRODUCT",
          referenceId: damagedRecord.id,
          performedById: auth.user.id,
          performedAt: damagedAt,
          note: reason,
        },
      });

      // 6. Diiwaangeli Activity Log.
      await tx.activityLog.create({
        data: {
          userId: auth.user.id,
          action: "CREATE",
          module: "DAMAGED_PRODUCT",
          description:
            `Recorded ${quantity} ${product.unit} damaged for ${product.name}. Reference: ${referenceNumber}`,
          referenceType: "DAMAGED_PRODUCT",
          referenceId: damagedRecord.id,
          newData: {
            reservationShortages: await shortageSnapshot([productId], tx),
            referenceNumber,
            productId,
            productName: product.name,
            quantity,
            reason,
            damagedAt: damagedAt.toISOString(),
            stockBefore,
            stockAfter,
          },
          ipAddress:
            request.headers.get("x-forwarded-for") || null,
          userAgent:
            request.headers.get("user-agent") || null,
        },
      });

      return {
        damagedRecord,
        stockBefore,
        stockAfter,
      };
    }, { isolationLevel: "Serializable" });

    return NextResponse.json(
      {
        success: true,
        message:
          "Damaged product recorded and inventory updated successfully.",
        data: {
          ...result.damagedRecord,
          stockBefore: result.stockBefore,
          stockAfter: result.stockAfter,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    const conflict = stockConflict(error);
    if (conflict) return conflict;
    if (error && typeof error === "object" && "code" in error && error.code === "P2025") {
      return NextResponse.json({ success: false, message: "Record changed. Reload before editing." }, { status: 409 });
    }
    const message =
      error instanceof Error ? error.message : "";

    if (message === "PRODUCT_NOT_FOUND") {
      return NextResponse.json(
        {
          success: false,
          message: "Product not found or inactive.",
        },
        { status: 404 }
      );
    }

    if (message === "INVENTORY_NOT_FOUND") {
      return NextResponse.json(
        {
          success: false,
          message: "Inventory record not found for this product.",
        },
        { status: 404 }
      );
    }

    if (message === "INSUFFICIENT_STOCK") {
      return NextResponse.json(
        {
          success: false,
          message: "Insufficient stock for this damaged quantity.",
        },
        { status: 409 }
      );
    }

    console.error("POST damaged product error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to record damaged product.",
      },
      { status: 500 }
    );
  }
}