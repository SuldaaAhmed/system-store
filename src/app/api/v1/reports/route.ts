import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/lib/permission-guard";

export async function GET(request: NextRequest) {
  const auth = await requirePermission(request, "reports.read");
  if (auth.response) return auth.response;
    if (!auth.user) return NextResponse.json({ success: false, message: "Authentication required." }, { status: 401 });
  return NextResponse.json({
    success: true,
    data: [
      "adjustments", "categories", "customers", "daily-operations", "damaged-products", "deliveries",
      "inventory", "low-stock", "out-of-stock", "products", "reservations",
      "samples", "stock-in", "stock-out", "transfers", "users", "verifications",
    ].map(key => ({ key, endpoint: `/api/v1/reports/${key}` })),
  });
}