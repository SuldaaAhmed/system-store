import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/lib/permission-guard";
import { fetchOperationalReport } from "@/lib/operational-reports";
import { pdfResponse } from "@/lib/pdf";

export async function GET(request: NextRequest) {
  try {
    const auth = await requirePermission(request, "pdf.export");
    if (auth.response) return auth.response;
    if (!auth.user) return NextResponse.json({ success: false, message: "Authentication required." }, { status: 401 });
    const rows = await fetchOperationalReport("customers", new URL(request.url).searchParams) as unknown as Record<string, unknown>[];
    const columns = [{"key": "fullName", "label": "Full name"}, {"key": "phone", "label": "Phone"}, {"key": "email", "label": "Email"}, {"key": "city", "label": "City"}, {"key": "customerType", "label": "Type"}, {"key": "status", "label": "Status"}];
    return await pdfResponse("Customers", rows, columns, "customers.pdf");
  } catch (error) {
    console.error("PDF CUSTOMERS ERROR", error);
    return NextResponse.json({ success: false, message: "Unable to generate customers PDF." }, { status: 500 });
  }
}