import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/lib/permission-guard";
import { fetchOperationalReport } from "@/lib/operational-reports";
import { pdfResponse } from "@/lib/pdf";

export async function GET(request: NextRequest) {
  try {
    const auth = await requirePermission(request, "pdf.export");
    if (auth.response) return auth.response;
    if (!auth.user) return NextResponse.json({ success: false, message: "Authentication required." }, { status: 401 });
    const rows = await fetchOperationalReport("stock-out", new URL(request.url).searchParams, auth.user) as unknown as Record<string, unknown>[];
    const columns = [{"key": "referenceNumber", "label": "Reference"}, {"key": "type", "label": "Type"}, {"key": "date", "label": "Date"}, {"key": "recordedBy.name", "label": "Recorded by"}];
    return await pdfResponse("Stock Out", rows, columns, "stock-out.pdf");
  } catch (error) {
    console.error("PDF STOCK-OUT ERROR", error);
    return NextResponse.json({ success: false, message: "Unable to generate stock-out PDF." }, { status: 500 });
  }
}