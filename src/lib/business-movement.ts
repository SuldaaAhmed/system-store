import { prisma } from "@/lib/prisma";

// A returned excess issue reduces issues, it is not a new receipt.
export function businessMovement<T extends { referenceType: string; direction: "IN" | "OUT"; quantity: number }>(row: T) {
  const direction = row.referenceType === "STOCK_IN" ? "IN" : row.referenceType === "STOCK_OUT" ? "OUT" : row.direction;
  return { ...row, direction, quantity: direction === row.direction ? row.quantity : -row.quantity };
}

export function businessTotals(rows: { referenceType: string; direction: "IN" | "OUT"; _sum: { quantity: number | null } }[]) {
  const totals = { IN: 0, OUT: 0 };
  for (const row of rows) {
    const entry = businessMovement({ ...row, quantity: row._sum.quantity ?? 0 });
    totals[entry.direction] += entry.quantity;
  }
  return totals;
}

// Raw history retains the time of the edit. The charts use the document date.
export function dashboardMovements(start: Date, end: Date = new Date()) {
  return prisma.$queryRaw<{
    referenceType: string; direction: "IN" | "OUT"; quantity: number; performedAt: Date;
  }[]>`
    SELECT m."referenceType", m.direction, m.quantity,
      COALESCE(receipt.date, issue.date, m."performedAt") AS "performedAt"
    FROM stock_movements m
    LEFT JOIN stock_ins receipt ON m."referenceType"='STOCK_IN' AND receipt.id=m."referenceId"
    LEFT JOIN stock_outs issue ON m."referenceType"='STOCK_OUT' AND issue.id=m."referenceId"
    WHERE m."warehouseId"='default-warehouse' AND m."referenceType"<>'STOCK_OUT_CORRECTION'
      AND COALESCE(receipt.date, issue.date, m."performedAt") BETWEEN ${start} AND ${end}
  `;
}
