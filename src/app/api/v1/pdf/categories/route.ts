import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/lib/permission-guard";
import { fetchOperationalReport } from "@/lib/operational-reports";
import { pdfResponse } from "@/lib/pdf";

export async function GET(request: NextRequest) {
  try {
    const auth = await requirePermission(request, "pdf.export");
    if (auth.response) return auth.response;
    if (!auth.user) return NextResponse.json({ success: false, message: "Authentication required." }, { status: 401 });
    const rows = await fetchOperationalReport("categories", new URL(request.url).searchParams) as unknown as Record<string, unknown>[];
    const columns = [{"key": "name", "label": "Category"}, {"key": "_count.products", "label": "Products"}, {"key": "status", "label": "Status"}];
    return await pdfResponse("Categories", rows, columns, "categories.pdf");
  } catch (error) {
    console.error("PDF CATEGORIES ERROR", error);
    return NextResponse.json({ success: false, message: "Unable to generate categories PDF." }, { status: 500 });
  }
}