import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/lib/permission-guard";
import { getDailyOperations, parseOperationsDate } from "@/lib/daily-operations-report";

export async function GET(request: NextRequest) {
  const auth = await requirePermission(request, "reports.read");
  if (auth.response) return auth.response;
  const day = parseOperationsDate(request.nextUrl.searchParams.get("date"));
  if (!day) return NextResponse.json({ success: false, message: "Choose a valid date in YYYY-MM-DD format." }, { status: 400 });
  try {
    const data = await getDailyOperations(day);
    return NextResponse.json({ success: true, data }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Daily Operations Report failed", error);
    return NextResponse.json({ success: false, message: "Unable to generate the Daily Operations Report." }, { status: 500 });
  }
}
