import { shortageSnapshot } from "@/services/reservation-shortages";
import { stockConflict } from "@/services/stock-request";
import { warehouseScope } from "@/modules/stock-out/transfer.service";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permission-guard";

type RouteContext = {
  params: Promise<{ id: string }>;
};

function errorResponse(message: string, status = 400) {
  return NextResponse.json(
    { success: false, message },
    { status }
  );
}

// GET: Hal diiwaan oo Damaged Product ah
export async function GET(
  request: NextRequest,
  { params }: RouteContext
) {
  try {
    const auth = await requirePermission(
      request,
      "damaged_products.read"
    );

    if (auth.response) return auth.response;

    const { id } = await params;

    const damagedProduct = await prisma.damagedProduct.findUnique({
      where: { id, OR: [{ transferReceiptItemId: null }, { warehouse: warehouseScope(auth.user) }] },
      include: {
        warehouse: { select: { id: true, name: true } },
        product: {
          include: {
            category: true,
            inventory: true,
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
    });

    if (!damagedProduct) {
      return errorResponse("Damaged product record not found.", 404);
    }

    return NextResponse.json({
      success: true,
      data: damagedProduct,
    });
  } catch (error) {
    console.error("GET DAMAGED PRODUCT ERROR:", error);

    return errorResponse(
      "Failed to retrieve damaged product.",
      500
    );
  }
}

// PATCH: Wax ka beddel diiwaanka
export async function PATCH(
  request: NextRequest,
  { params }: RouteContext
) {
  try {
    const auth = await requirePermission(
      request,
      "damaged_products.update"
    );

    if (auth.response) return auth.response;

    const { id } = await params;
    const body = await request.json();

    const existing = await prisma.damagedProduct.findFirst({
      where: { id, transferReceiptItemId: null },
      include: {
        product: {
          include: {
            inventory: true,
          },
        },
      },
    });

    if (!existing) {
      return errorResponse("Damaged product record not found.", 404);
    }

    if (body.updatedAt !== undefined && body.updatedAt !== existing.updatedAt.toISOString()) {
      return errorResponse("Record changed. Reload before editing.", 409);
    }

    const reason =
      body.reason !== undefined
        ? String(body.reason).trim()
        : existing.reason;

    const note =
      body.note !== undefined
        ? body.note
        : existing.note;

    const quantity =
      body.quantity !== undefined
        ? Number(body.quantity)
        : existing.quantity;

    const damagedAt =
      body.damagedAt !== undefined
        ? new Date(body.damagedAt)
        : existing.damagedAt;

    if (!reason) {
      return errorResponse("Damage reason is required.");
    }

    if (!Number.isInteger(quantity) || quantity <= 0) {
      return errorResponse(
        "Quantity must be a positive whole number."
      );
    }

    if (typeof note !== "string" && note !== null) {
      return errorResponse("Note must be text or null.");
    }

    if (Number.isNaN(damagedAt.getTime())) {
      return errorResponse("Invalid damaged date.");
    }

    const quantityDifference = quantity - existing.quantity;

    const updated = await prisma.$transaction(async (tx) => {
      const inventory = await tx.inventory.findUnique({
        where: {
          productId_warehouseId: { productId: existing.productId, warehouseId: "default-warehouse" },
        },
      });

      if (!inventory) {
        throw new Error("INVENTORY_NOT_FOUND");
      }

      // Quantity kordhay: stock dheeraad ah ayaa laga jarayaa.
      if (quantityDifference > 0) {
        const result = await tx.inventory.updateMany({
          where: { warehouseId: "default-warehouse",
            productId: existing.productId,
            currentQuantity: {
              gte: quantityDifference,
            },
          },
          data: {
            currentQuantity: {
              decrement: quantityDifference,
            },
          },
        });

        if (result.count === 0) {
          throw new Error("INSUFFICIENT_STOCK");
        }
      }

      // Quantity yaraaday: stock ayaa dib loogu celinayaa.
      if (quantityDifference < 0) {
        await tx.inventory.update({
          where: {
            productId_warehouseId: { productId: existing.productId, warehouseId: "default-warehouse" },
          },
          data: {
            currentQuantity: {
              increment: Math.abs(quantityDifference),
            },
          },
        });
      }

      const updatedInventory = await tx.inventory.findUniqueOrThrow({
        where: {
          productId_warehouseId: { productId: existing.productId, warehouseId: "default-warehouse" },
        },
      });

      // Movement cusub wuxuu diiwaangelinayaa sixitaanka.
      if (quantityDifference !== 0) {
        const previous = await tx.stockMovement.aggregate({
          where: { referenceType: "DAMAGED_PRODUCT", referenceId: id, productId: existing.productId },
          _max: { revision: true },
        });
        await tx.stockMovement.create({
          data: {
            productId: existing.productId,
            movementType:
              quantityDifference > 0
                ? "DAMAGED_OUT"
                : "ADJUSTMENT_IN",
            direction:
              quantityDifference > 0 ? "OUT" : "IN",
            quantity: Math.abs(quantityDifference),
            stockBefore: inventory.currentQuantity,
            stockAfter: updatedInventory.currentQuantity,
            referenceType: "DAMAGED_PRODUCT",
            referenceId: existing.id,
            revision: (previous._max.revision ?? 0) + 1,
            performedById: auth.user!.id,
            performedAt: new Date(),
            note: `Damaged product quantity corrected. Old: ${existing.quantity}, New: ${quantity}`,
          },
        });
      }

      const record = await tx.damagedProduct.update({
        where: { id, updatedAt: existing.updatedAt, quantity: existing.quantity },
        data: {
          quantity,
          reason,
          damagedAt,
          note,
        },
        include: {
          product: {
            include: {
              category: true,
              inventory: true,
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
      });

      await tx.activityLog.create({
        data: {
          userId: auth.user!.id,
          action: "UPDATE",
          module: "DAMAGED_PRODUCT",
          description: `Updated damaged product ${record.referenceNumber}. Quantity changed from ${existing.quantity} to ${quantity}.`,
          referenceType: "DAMAGED_PRODUCT",
          referenceId: record.id,
          oldData: {
            quantity: existing.quantity,
            reason: existing.reason,
            note: existing.note,
          },
          newData: {
            reservationShortages: await shortageSnapshot([existing.productId], tx),
            quantity,
            reason,
            note,
          },
        },
      });

      return record;
    }, { isolationLevel: "Serializable" });

    return NextResponse.json({
      success: true,
      message: "Damaged product updated successfully.",
      data: updated,
    });
  } catch (error) {
    const conflict = stockConflict(error);
    if (conflict) return conflict;
    if (error && typeof error === "object" && "code" in error && error.code === "P2025") {
      return NextResponse.json({ success: false, message: "Record changed. Reload before editing." }, { status: 409 });
    }
    console.error("PATCH DAMAGED PRODUCT ERROR:", error);

    if (error instanceof Error) {
      if (error.message === "INSUFFICIENT_STOCK") {
        return errorResponse(
          "Insufficient stock to increase damaged quantity.",
          409
        );
      }

      if (error.message === "INVENTORY_NOT_FOUND") {
        return errorResponse("Product inventory not found.", 404);
      }
    }

    return errorResponse(
      "Failed to update damaged product.",
      500
    );
  }
}

// DELETE: Diiwaanka stock-ga lama tirtirayo.
export async function DELETE(
  request: NextRequest,
  { params }: RouteContext
) {
  try {
    const auth = await requirePermission(
      request,
      "damaged_products.delete"
    );

    if (auth.response) return auth.response;

    const { id } = await params;

    const existing = await prisma.damagedProduct.findFirst({
      where: { id, transferReceiptItemId: null },
      select: {
        id: true,
        referenceNumber: true,
      },
    });

    if (!existing) {
      return errorResponse("Damaged product record not found.", 404);
    }

    return NextResponse.json(
      {
        success: false,
        message:
          "Damaged product records cannot be deleted because they are part of stock history. Use a corrective stock adjustment instead.",
      },
      { status: 409 }
    );
  } catch (error) {
    console.error("DELETE DAMAGED PRODUCT ERROR:", error);

    return errorResponse(
      "Failed to process damaged product request.",
      500
    );
  }
}