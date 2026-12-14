import { stockRequest, stockConflict } from "@/services/stock-request";
import { generateReferenceNumber } from "@/lib/reference-number";
import { Prisma } from "@prisma/client";
import type { NextRequest } from "next/server";
import { z } from "zod";

import { apiFailure, apiSuccess } from "@/lib/api-response";
import { requirePermission } from "@/lib/permission-guard";
import { prisma } from "@/lib/prisma";

const openingBalanceSchema = z.strictObject({
  productId: z.string().trim().min(1),
  quantity: z.number().int().min(1).max(2147483647),
  date: z.iso.date().optional(),
  note: z.string().trim().max(500).optional(),
});

export async function POST(request: NextRequest) {
  try {
    const auth = await requirePermission(request, "stock_in.create");
    if (auth.response) return auth.response;
    if (!auth.user) return apiFailure("Authentication required.", 401);

    const body: unknown = await request.json().catch(() => null);
    const identity = await stockRequest(request, body, auth.user.id, true);
    if (identity.response) return identity.response;
    const parsed = openingBalanceSchema.safeParse(body);
    if (!parsed.success) {
      return apiFailure(parsed.error.issues[0]?.message ?? "Invalid opening balance.", 400);
    }

    const { productId, quantity, date, note } = parsed.data;
    const userId = auth.user.id;
    const receiptDate = date ? new Date(date) : new Date();
    const receipt = await prisma.$transaction(async (tx) => {
      const product = await tx.product.findFirst({
        where: { id: productId, status: "ACTIVE" },
        select: { name: true, unit: true },
      });
      if (!product) return null;

      // A second opening is a correction and requires an approved adjustment.
      const prior = await tx.stockMovement.findFirst({
        where: { productId, warehouseId: "default-warehouse" }, select: { id: true },
      });
      if (prior) throw new Error("ALREADY_OPENED");

      const referenceNumber = await generateReferenceNumber("STOCK_IN", tx);
      const record = await tx.stockIn.create({
        data: {
          referenceNumber,
          receiptRequestId: identity.id,
          receiptRequestHash: identity.hash,
          type: "OPENING_BALANCE",
          status: "RECEIVED",
          date: receiptDate,
          note,
          receivedById: userId,
          items: { create: { productId, receivedQuantity: quantity, note } },
        },
        include: { items: { include: { product: { select: { name: true, unit: true } } } } },
      });

      const { currentQuantity: stockAfter } = await tx.inventory.upsert({
        where: { productId_warehouseId: { productId, warehouseId: "default-warehouse" } },
        create: { productId, currentQuantity: quantity },
        update: { currentQuantity: { increment: quantity } },
        select: { currentQuantity: true },
      });
      const stockBefore = stockAfter - quantity;
      const reference = { referenceType: "STOCK_IN", referenceId: record.id } as const;
      const description = `Recorded an opening balance of ${quantity} ${product.unit} for ${product.name}.`;

      await tx.stockMovement.create({
        data: {
          ...reference,
          productId,
          movementType: "STOCK_IN",
          direction: "IN",
          quantity,
          stockBefore,
          stockAfter,
          performedById: userId,
          performedAt: receiptDate,
          note,
        },
      });
      await tx.activityLog.create({
        data: {
          ...reference,
          userId,
          action: "STOCK_IN",
          module: "STOCK_IN",
          description,
          newData: { referenceNumber, productId, quantity, stockBefore, stockAfter },
        },
      });
      await tx.notification.create({
        data: { ...reference, userId, type: "STOCK_IN", title: "Opening Balance Recorded", message: description },
      });

      return record;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

    if (!receipt) return apiFailure("Product was not found or is inactive.", 404);
    return apiSuccess(receipt, "Opening balance recorded.", 201);
  } catch (error) {
    const conflict = stockConflict(error);
    if (conflict) return conflict;
    if (error instanceof Error && error.message === "ALREADY_OPENED") {
      return apiFailure("This product already has movements. Use an approved adjustment.", 409);
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && ["P2002", "P2034"].includes(error.code)) {
      return apiFailure("Stock changed while saving. Please try again.", 409);
    }
    console.error("CREATE OPENING BALANCE ERROR:", error);
    return apiFailure("Failed to record opening balance.", 500);
  }
}
