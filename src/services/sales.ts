import type { Prisma } from "@prisma/client";

export class InvalidSales extends Error {}

// Hold the active row until the issue commits, including concurrent deactivation.
export async function requireActiveSales(tx: Prisma.TransactionClient, id: unknown) {
  if (typeof id !== "string" || !id.trim()) throw new InvalidSales("Select Sales.");
  const rows = await tx.$queryRaw<{ id: string }[]>`
    SELECT id FROM sales WHERE id = ${id} AND "isActive" FOR SHARE
  `;
  if (!rows.length) throw new InvalidSales("Select an active Sales member.");
  return id;
}
