import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permission-guard";
import { pdfResponse } from "@/lib/pdf";

export async function GET(request: NextRequest) {
  try {
    const auth = await requirePermission(request, "pdf.export");
    if (auth.response) return auth.response;
    if (!auth.user) return NextResponse.json({ success: false, message: "Authentication required." }, { status: 401 });
    const [products, categories, customers, stock, lowRows, outOfStock, stockIn, stockOut] = await Promise.all([
      prisma.product.count({ where: { status: "ACTIVE" } }),
      prisma.category.count({ where: { status: "ACTIVE" } }),
      prisma.customer.count({ where: { status: "ACTIVE" } }),
      prisma.inventory.aggregate({ where: { warehouseId: "default-warehouse" }, _sum: { currentQuantity: true } }),
      prisma.inventory.findMany({ where: { warehouseId: "default-warehouse", product: { status: "ACTIVE" } }, select: { currentQuantity: true, product: { select: { minimumStock: true } } } }),
      prisma.inventory.count({ where: { warehouseId: "default-warehouse", currentQuantity: 0 } }),
      prisma.stockIn.count(),
      prisma.stockOut.count(),
    ]);
    const low = lowRows.filter(x => x.currentQuantity > 0 && x.currentQuantity <= x.product.minimumStock).length;
    const rows = [
      { metric: "Active products", value: products }, { metric: "Active categories", value: categories },
      { metric: "Active customers", value: customers }, { metric: "Total stock quantity", value: stock._sum.currentQuantity ?? 0 },
      { metric: "Low stock products", value: low }, { metric: "Out of stock products", value: outOfStock },
      { metric: "Stock In records", value: stockIn }, { metric: "Stock Out records", value: stockOut },
    ];
    return await pdfResponse("Dashboard Stock Summary", rows, [{ key: "metric", label: "Metric" }, { key: "value", label: "Value" }], "dashboard.pdf");
  } catch (error) {
    console.error("PDF DASHBOARD ERROR", error);
    return NextResponse.json({ success: false, message: "Unable to generate dashboard PDF." }, { status: 500 });
  }
}