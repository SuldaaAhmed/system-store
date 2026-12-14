import { NextRequest, NextResponse } from "next/server";

import { getDailyStockMovementReport, parseDailyStockPeriod } from "@/lib/daily-stock-movement-report";
import { requirePermission } from "@/lib/permission-guard";

export async function GET(request: NextRequest) {
  const auth = await requirePermission(request, "reports.read");
  if (auth.response) return auth.response;

  const period = parseDailyStockPeriod(request.nextUrl.searchParams);
  if (!period) {
    return NextResponse.json(
      { success: false, message: "Choose a valid date or a date range of up to 366 days." },
      { status: 400 },
    );
  }

  try {
    const products = await getDailyStockMovementReport(period);
    return NextResponse.json(
      { success: true, data: { startDate: period.startDate, endDate: period.endDate, products } },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("DAILY STOCK MOVEMENT REPORT ERROR", error);
    return NextResponse.json({ success: false, message: "Unable to generate the daily stock movement report." }, { status: 500 });
  }
}
