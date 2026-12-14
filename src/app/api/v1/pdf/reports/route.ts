import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/lib/permission-guard";
import { pdfResponse } from "@/lib/pdf";

export async function GET(request: NextRequest) {
  const auth = await requirePermission(request, "pdf.export");
  if (auth.response) return auth.response;
    if (!auth.user) return NextResponse.json({ success: false, message: "Authentication required." }, { status: 401 });
  const rows = [
    { report: "Products", endpoint: "/api/v1/reports/products" },
    { report: "Categories", endpoint: "/api/v1/reports/categories" },
    { report: "Inventory", endpoint: "/api/v1/reports/inventory" },
    { report: "Stock In", endpoint: "/api/v1/reports/stock-in" },
    { report: "Stock Out", endpoint: "/api/v1/reports/stock-out" },
    { report: "Customers", endpoint: "/api/v1/reports/customers" },
    { report: "Deliveries", endpoint: "/api/v1/reports/deliveries" },
  ];
  try {
    return await pdfResponse("Operational Reports Index", rows, [{ key: "report", label: "Report" }, { key: "endpoint", label: "Endpoint" }], "reports-index.pdf");
  } catch (error) {
    console.error("PDF REPORT INDEX ERROR", error);
    return NextResponse.json({ success: false, message: "Unable to generate reports PDF." }, { status: 500 });
  }
}