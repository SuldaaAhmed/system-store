import { Prisma } from "@prisma/client";
import { z } from "zod";

import { prisma } from "@/lib/prisma";

const dayMs = 24 * 60 * 60 * 1000;
const maxDays = 366;
const dates = z.object({ startDate: z.iso.date(), endDate: z.iso.date() });

export function parseDailyStockPeriod(params: URLSearchParams, now = new Date()) {
  const today = now.toISOString().slice(0, 10);
  const startDate = params.get("startDate") ?? today;
  const endDate = params.get("endDate") ?? startDate;
  const result = dates.safeParse({ startDate, endDate });
  if (!result.success) return null;

  const start = Date.parse(startDate);
  const end = Date.parse(endDate);
  const days = (end - start) / dayMs + 1;
  if (days < 1 || days > maxDays) return null;
  return { startDate, endDate, start, days };
}

type Period = NonNullable<ReturnType<typeof parseDailyStockPeriod>>;
type MovementTotal = { productId: string; day: string | null; received: bigint; stockOut: bigint };

export async function getDailyStockMovementReport(period: Period) {
  const [products, totals] = await prisma.$transaction([
    prisma.product.findMany({
      where: { status: "ACTIVE" },
      select: { id: true, name: true },
      orderBy: [{ name: "asc" }, { id: "asc" }],
    }),
    prisma.$queryRaw<MovementTotal[]>` 
      WITH posted AS (
        -- Restate the original issue once. The two correction postings remain in raw history.
        SELECT COALESCE(corrected."productId", movement."productId") AS "productId",
          CASE WHEN movement."referenceType" = 'STOCK_IN' THEN 'IN'
               WHEN movement."referenceType" = 'STOCK_OUT' THEN 'OUT'
               ELSE movement.direction END AS direction,
          CASE WHEN (movement."referenceType" = 'STOCK_IN' AND movement.direction = 'OUT')
                 OR (movement."referenceType" = 'STOCK_OUT' AND movement.direction = 'IN')
               THEN -movement.quantity ELSE movement.quantity END AS quantity,
          COALESCE(receipt.date, issue.date, movement."performedAt")::date AS day
        FROM stock_movements AS movement
        LEFT JOIN stock_out_corrections AS correction ON correction."originalId" = movement.id
        LEFT JOIN stock_movements AS corrected ON corrected.id = correction."replacementId"
        JOIN products AS product ON product.id = COALESCE(corrected."productId", movement."productId") AND product.status = 'ACTIVE'
        LEFT JOIN stock_ins AS receipt ON movement."referenceType" = 'STOCK_IN'
          AND receipt.id = movement."referenceId" AND receipt.status = 'RECEIVED'
        LEFT JOIN stock_outs AS issue ON movement."referenceType" = 'STOCK_OUT'
          AND issue.id = movement."referenceId" AND (issue.status = 'COMPLETED' OR issue."transferStatus" IS NOT NULL)
        LEFT JOIN adjustments AS adjustment ON movement."referenceType" = 'ADJUSTMENT'
          AND adjustment.id = movement."referenceId" AND adjustment.status = 'APPROVED'
        LEFT JOIN stock_verifications AS verification ON movement."referenceType" = 'STOCK_VERIFICATION'
          AND verification.id = movement."referenceId" AND verification.status = 'APPROVED'
        LEFT JOIN damaged_products AS damage ON movement."referenceType" = 'DAMAGED_PRODUCT'
          AND damage.id = movement."referenceId"
        LEFT JOIN reservations AS reservation ON movement."referenceType" = 'RESERVATION'
          AND reservation.id = movement."referenceId" AND reservation.status = 'COMPLETED'
        WHERE movement."warehouseId" = 'default-warehouse' AND (
          receipt.id IS NOT NULL OR issue.id IS NOT NULL OR adjustment.id IS NOT NULL
          OR verification.id IS NOT NULL OR damage.id IS NOT NULL OR reservation.id IS NOT NULL
        )
      )
      SELECT "productId",
        CASE WHEN day >= ${period.startDate}::date THEN to_char(day, 'YYYY-MM-DD') END AS day,
        COALESCE(SUM(quantity) FILTER (WHERE direction = 'IN'), 0) AS received,
        COALESCE(SUM(quantity) FILTER (WHERE direction = 'OUT'), 0) AS "stockOut"
      FROM posted
      WHERE day <= ${period.endDate}::date
      GROUP BY 1, 2
    `,
  ], { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });

  const dates = Array.from({ length: period.days }, (_, day) =>
    new Date(period.start + day * dayMs).toISOString().slice(0, 10)
  );
  const byProduct = new Map<string, Map<string | null, MovementTotal>>();
  for (const total of totals) {
    const movements = byProduct.get(total.productId) ?? new Map();
    movements.set(total.day, total);
    byProduct.set(total.productId, movements);
  }

  return products.map(({ id, name }) => {
    const movements = byProduct.get(id);
    const earlier = movements?.get(null);
    // Product creation starts at zero. Opening stock is itself a posted receipt.
    let balance = Number(earlier?.received ?? 0) - Number(earlier?.stockOut ?? 0);
    return {
      id,
      name,
      days: dates.map((date) => {
        const movement = movements?.get(date);
        const openingBalance = balance;
        const received = Number(movement?.received ?? 0);
        const stockOut = Number(movement?.stockOut ?? 0);
        balance += received - stockOut;
        return { date, openingBalance, received, stockOut, closingBalance: balance };
      }),
    };
  });
}
