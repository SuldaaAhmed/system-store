import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

type DbClient = Prisma.TransactionClient | typeof prisma;

export type StockBalance = {
  productId: string;
  currentQuantity: number;
  reservedQuantity: number;
  availableQuantity: number;
};

export function activeHold(now = new Date()): Prisma.ReservationWhereInput {
  return { status: "ACTIVE", OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] };
}

export function availableUnits(physical: number, reserved: number) {
  return Math.max(0, physical - reserved);
}

export async function getStockBalance(
  productId: string,
  tx: DbClient = prisma,
  warehouseId = "default-warehouse",
): Promise<StockBalance> {
  if (!productId.trim()) {
    throw new Error("Product ID is required.");
  }

  const inventory = await tx.inventory.findUnique({
      where: {
        productId_warehouseId: { productId, warehouseId },
      },
      select: {
        currentQuantity: true,
      },
  });
  const reserved = warehouseId === "default-warehouse" ? await tx.reservationItem.aggregate({
      where: {
        productId,
        reservation: activeHold(),
      },
      _sum: {
        quantity: true,
      },
  }) : null;

  const currentQuantity =
    inventory?.currentQuantity ?? 0;

  const reservedQuantity =
    reserved?._sum.quantity ?? 0;

  return {
    productId,
    currentQuantity,
    reservedQuantity,
    availableQuantity: availableUnits(currentQuantity, reservedQuantity),
  };
}

export async function assertAvailableStock(
  productId: string,
  requestedQuantity: number,
  tx: DbClient = prisma,
): Promise<StockBalance> {
  if (
    !Number.isInteger(requestedQuantity) ||
    requestedQuantity <= 0
  ) {
    throw new Error(
      "Requested quantity must be a positive whole number.",
    );
  }

  const balance = await getStockBalance(
    productId,
    tx,
  );

  if (
    requestedQuantity > balance.availableQuantity
  ) {
    throw new Error(
      `Insufficient available stock. Available: ${balance.availableQuantity}; requested: ${requestedQuantity}.`,
    );
  }

  return balance;
}

export async function getManyStockBalances(
  productIds: string[],
  tx: DbClient = prisma,
  now = new Date(),
): Promise<StockBalance[]> {
  const ids = [...new Set(productIds.map(id => id.trim()).filter(Boolean))];
  if (!ids.length) return [];
  const inventory = await tx.inventory.findMany({
    where: { productId: { in: ids }, warehouseId: "default-warehouse" },
    select: { productId: true, currentQuantity: true },
  });
  const holds = await tx.reservationItem.groupBy({
    by: ["productId"],
    where: { productId: { in: ids }, reservation: activeHold(now) },
    _sum: { quantity: true },
  });
  const quantities = new Map(inventory.map(row => [row.productId, row.currentQuantity]));
  const reserved = new Map(holds.map(row => [row.productId, row._sum.quantity ?? 0]));
  return ids.map(productId => {
    const currentQuantity = quantities.get(productId) ?? 0;
    const reservedQuantity = reserved.get(productId) ?? 0;
    return { productId, currentQuantity, reservedQuantity,
      availableQuantity: availableUnits(currentQuantity, reservedQuantity) };
  });
}

export class InsufficientStock extends Error {
  constructor(readonly availableQuantity: number, readonly requestedQuantity: number) {
    super("Insufficient available stock.");
  }
}

// Call only in the same serializable transaction as the issue and ledger writes.
export async function issueAvailableStock(tx: Prisma.TransactionClient, productId: string, quantity: number) {
  const balance = await getStockBalance(productId, tx);
  if (balance.availableQuantity < quantity) throw new InsufficientStock(balance.availableQuantity, quantity);
  const rows = await tx.inventory.updateManyAndReturn({
    where: { warehouseId: "default-warehouse", productId, currentQuantity: { gte: quantity } },
    data: { currentQuantity: { decrement: quantity } },
    select: { currentQuantity: true },
  });
  if (rows.length !== 1) throw new InsufficientStock(0, quantity);
  return { stockAfter: rows[0].currentQuantity, stockBefore: rows[0].currentQuantity + quantity };
}
