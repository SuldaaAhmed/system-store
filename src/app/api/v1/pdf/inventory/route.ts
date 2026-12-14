import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/lib/permission-guard";
import { fetchOperationalReport } from "@/lib/operational-reports";
import { pdfResponse } from "@/lib/pdf";

export async function GET(request: NextRequest) {
  try {
    const auth = await requirePermission(request, "pdf.export");
    if (auth.response) return auth.response;
    if (!auth.user) return NextResponse.json({ success: false, message: "Authentication required." }, { status: 401 });
    const rows = await fetchOperationalReport("inventory", new URL(request.url).searchParams) as unknown as Record<string, unknown>[];
    const columns = [{"key": "product.name", "label": "Product"}, {"key": "product.category.name", "label": "Category"}, {"key": "currentQuantity", "label": "Quantity"}, {"key": "product.unit", "label": "Unit"}, {"key": "product.minimumStock", "label": "Minimum"}];
    return await pdfResponse("Inventory", rows, columns, "inventory.pdf");
  } catch (error) {
    console.error("PDF INVENTORY ERROR", error);
    return NextResponse.json({ success: false, message: "Unable to generate inventory PDF." }, { status: 500 });
  }
}