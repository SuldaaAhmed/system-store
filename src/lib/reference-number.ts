import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export type ReferenceClient = Pick<Prisma.TransactionClient, "$queryRaw">;

type ReferencePrefix =
  | "STOCK_IN"
  | "STOCK_OUT"
  | "DELIVERY"
  | "RESERVATION";

const prefixes: Record<ReferencePrefix, string> = {
  STOCK_IN: "SIN",
  STOCK_OUT: "SOUT",
  DELIVERY: "DEL",
  RESERVATION: "RES",
};

export async function generateReferenceNumber(
  type: ReferencePrefix,
  db: ReferenceClient = prisma
): Promise<string> {
  const prefix = prefixes[type];

  // PostgreSQL reserves numbers across processes, including rolled back requests.
  const sequence = `stockflow_${prefix.toLowerCase()}_seq`;
  const [row] = await db.$queryRaw<{ value: bigint }[]>
    `SELECT nextval(${sequence}::regclass) AS value`;
  if (!row || row.value < BigInt(1)) throw new Error("Invalid reference sequence value");
  return `${prefix}-${String(row.value).padStart(5, "0")}`;
}
