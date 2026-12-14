import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/lib/permission-guard";
import { fetchOperationalReport } from "@/lib/operational-reports";
import { pdfResponse } from "@/lib/pdf";

export async function GET(request: NextRequest) {
  try {
    const auth = await requirePermission(request, "pdf.export");
    if (auth.response) return auth.response;
    if (!auth.user) return NextResponse.json({ success: false, message: "Authentication required." }, { status: 401 });
    const rows = await fetchOperationalReport("products", new URL(request.url).searchParams) as unknown as Record<string, unknown>[];
    const columns = [{"key": "name", "label": "Product"}, {"key": "category.name", "label": "Category"}, {"key": "unit", "label": "Unit"}, {"key": "minimumStock", "label": "Minimum"}, {"key": "status", "label": "Status"}];
    return await pdfResponse("Products", rows, columns, "products.pdf");
  } catch (error) {
    console.error("PDF PRODUCTS ERROR", error);
    return NextResponse.json({ success: false, message: "Unable to generate products PDF." }, { status: 500 });
  }
}