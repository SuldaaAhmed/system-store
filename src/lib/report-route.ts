import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/lib/permission-guard";
import { fetchOperationalReport, ReportKey } from "@/lib/operational-reports";

export async function reportRoute(request: NextRequest, key: ReportKey) {
  try {
    const auth = await requirePermission(request, "reports.read");
    if (auth.response) return auth.response;
    if (!auth.user) return NextResponse.json({ success: false, message: "Authentication required." }, { status: 401 });
    if (key === "users") {
      const userAccess = await requirePermission(request, "users.read");
      if (userAccess.response) return userAccess.response;
    }
    const rows = await fetchOperationalReport(key, new URL(request.url).searchParams, auth.user);
    return NextResponse.json({ success: true, message: `${key} report retrieved.`, data: rows, meta: { count: rows.length } }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error(`REPORT ${key} ERROR`, error);
    return NextResponse.json({ success: false, message: "Unable to generate report." }, { status: 500 });
  }
}