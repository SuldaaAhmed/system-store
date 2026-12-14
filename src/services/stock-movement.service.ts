import {
  MovementDirection,
  Prisma,
  ReferenceType,
  StockMovementType,
} from "@prisma/client";

import { prisma } from "@/lib/prisma";

type DbClient = Prisma.TransactionClient | typeof prisma;

export type RecordStockMovementInput = {
  productId: string;
  warehouseId?: string;
  performedAt?: Date;
  allowInactiveReceipt?: boolean;
  movementType: StockMovementType;
  direction: MovementDirection;
  quantity: number;
  referenceType: ReferenceType;
  referenceId: string;
  performedById: string;
  note?: string | null;
};

export async function recordStockMovement(
  input: RecordStockMovementInput,
  tx: DbClient,
) {
  if (!input.productId.trim()) {
    throw new Error("Product ID is required.");
  }

  if (!input.referenceId.trim()) {
    throw new Error("Reference ID is required.");
  }

  if (!input.performedById.trim()) {
    throw new Error("Performed by user ID is required.");
  }

  if (
    !Number.isInteger(input.quantity) ||
    input.quantity <= 0
  ) {
    throw new Error(
      "Movement quantity must be a positive whole number.",
    );
  }

  if (
    input.direction !== MovementDirection.IN &&
    input.direction !== MovementDirection.OUT
  ) {
    throw new Error("Invalid stock movement direction.");
  }

  const warehouseId = input.warehouseId ?? "default-warehouse";
  const product = await tx.product.findUnique({
    where: {
      id: input.productId,
    },
    select: {
      id: true,
      status: true,
    },
  });

  if (!product || (product.status !== "ACTIVE" && !input.allowInactiveReceipt)) {
    throw new Error(
      "Product does not exist or is inactive.",
    );
  }

  const inventory = await tx.inventory.upsert({
    where: {
      productId_warehouseId: { productId: input.productId, warehouseId },
    },
    create: {
      productId: input.productId,
      warehouseId,
      currentQuantity: 0,
    },
    update: {},
    select: {
      currentQuantity: true,
    },
  });

  const stockBefore = inventory.currentQuantity;

  const stockAfter =
    input.direction === MovementDirection.IN
      ? stockBefore + input.quantity
      : stockBefore - input.quantity;

  if (stockAfter > 2147483647) throw new Error("Stock exceeds inventory capacity.");

  if (stockAfter < 0) {
    throw new Error(
      `Insufficient physical stock. Current stock: ${stockBefore}; requested: ${input.quantity}.`,
    );
  }

  /*
   * Optimistic concurrency protection:
   * Update succeeds only if currentQuantity still equals
   * the quantity we read above.
   *
   * If another transaction changes the quantity first,
   * updated.count becomes 0 and the caller must retry.
   */
  const updated = await tx.inventory.updateMany({
    where: { warehouseId,
      productId: input.productId,
      currentQuantity: stockBefore,
      ...(input.direction === MovementDirection.OUT
        ? {
            currentQuantity: {
              equals: stockBefore,
              gte: input.quantity,
            },
          }
        : {}),
    },
    data: {
      currentQuantity: {
        set: stockAfter,
      },
    },
  });

  if (updated.count !== 1) {
    throw new Error(
      "Stock changed during this operation. Refresh and retry.",
    );
  }

  const movement = await tx.stockMovement.create({
    data: {
      productId: input.productId,
      warehouseId,
      performedAt: input.performedAt,
      movementType: input.movementType,
      direction: input.direction,
      quantity: input.quantity,
      stockBefore,
      stockAfter,
      referenceType: input.referenceType,
      referenceId: input.referenceId,
      performedById: input.performedById,
      note: input.note?.trim() || null,
    },
  });

  return movement;
}