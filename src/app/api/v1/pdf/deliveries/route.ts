import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/lib/permission-guard";
import { fetchOperationalReport } from "@/lib/operational-reports";
import { pdfResponse } from "@/lib/pdf";

export async function GET(request: NextRequest) {
  try {
    const auth = await requirePermission(request, "pdf.export");
    if (auth.response) return auth.response;
    if (!auth.user) return NextResponse.json({ success: false, message: "Authentication required." }, { status: 401 });
    const rows = await fetchOperationalReport("deliveries", new URL(request.url).searchParams) as unknown as Record<string, unknown>[];
    const columns = [{"key": "referenceNumber", "label": "Reference"}, {"key": "deliveryStaff.fullName", "label": "Staff"}, {"key": "status", "label": "Status"}, {"key": "pickedUpAt", "label": "Picked up"}];
    return await pdfResponse("Deliveries", rows, columns, "deliveries.pdf");
  } catch (error) {
    console.error("PDF DELIVERIES ERROR", error);
    return NextResponse.json({ success: false, message: "Unable to generate deliveries PDF." }, { status: 500 });
  }
}