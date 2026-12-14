import { prisma } from "@/lib/prisma";
import { activeHold, getManyStockBalances } from "./stock-calculation.service";

type Client = NonNullable<Parameters<typeof getManyStockBalances>[1]>;

// The deficit belongs to the product pool. No customer gets implicit priority.
export async function shortageSnapshot(productIds: string[], tx: Client, now = new Date()) {
  const balances = await getManyStockBalances(productIds, tx, now);
  const short = balances.filter(b => b.reservedQuantity > b.currentQuantity);
  if (!short.length) return [];
  const holds = await tx.reservationItem.findMany({
    where: { productId: { in: short.map(b => b.productId) }, reservation: activeHold(now) },
    select: { productId: true, reservationId: true, quantity: true, product: { select: { name: true, unit: true } } },
  });
  return short.map(({ productId, currentQuantity, reservedQuantity }) => {
    const affected = holds.filter(h => h.productId === productId);
    return {
      productId, currentQuantity, reservedQuantity, shortage: reservedQuantity - currentQuantity,
      name: affected[0]?.product.name ?? productId, unit: affected[0]?.product.unit ?? "",
      reservations: affected.map(({ reservationId, quantity }) => ({ reservationId, quantity })),
    };
  });
}

export async function flagShortages<T extends { id: string; items: { productId: string }[] }>(
  rows: T[], tx: Client = prisma,
) {
  const snapshot = await shortageSnapshot(rows.flatMap(r => r.items.map(i => i.productId)), tx);
  return rows.map(row => ({
    ...row,
    shortages: snapshot.flatMap(({ reservations, ...info }) =>
      reservations.some(r => r.reservationId === row.id) ? [info] : []),
  }));
}
