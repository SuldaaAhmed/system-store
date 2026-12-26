import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requirePermission } from "@/lib/permission-guard";
import { prisma } from "@/lib/prisma";
import { DEFAULT_WAREHOUSE, warehouseScope } from "@/modules/stock-out/transfer.service";

export async function GET(request: NextRequest) {
  const auth = await requirePermission(request, "reports.read");
  if (!auth.user) return auth.response;
  const params = request.nextUrl.searchParams;
  const dates = z.object({ from: z.iso.date(), to: z.iso.date() }).safeParse(Object.fromEntries(params));
  if (!dates.success || dates.data.from > dates.data.to) {
    return NextResponse.json({ success: false, message: "Invalid Sales date range." }, { status: 400 });
  }
  // Nairobi business days, inclusive of the selected end date.
  const start = new Date(dates.data.from + "T00:00:00+03:00");
  const end = new Date(dates.data.to + "T00:00:00+03:00");
  end.setUTCDate(end.getUTCDate() + 1);
  const warehouses = await prisma.warehouse.findMany({
    where: warehouseScope(auth.user), select: { id: true, name: true },
  });
  const selected = params.get("warehouseId");
  const ids = warehouses.filter(w => !selected || selected === w.id).map(w => w.id);
  const orders = await prisma.stockOut.findMany({
    where: {
      type: { in: ["CUSTOMER", "CASH_CUSTOMER"] },
      date: { gte: start, lt: end },
      OR: [
        { sourceWarehouseId: { in: ids } },
        ...(ids.includes(DEFAULT_WAREHOUSE) ? [{ sourceWarehouseId: null }] : []),
      ],
    },
    select: {
      id: true, referenceNumber: true, invoiceNumber: true, date: true, salesId: true,
      customer: { select: { fullName: true } }, cashCustomerName: true,
      items: { select: { quantity: true } },
    },
    orderBy: { date: "desc" },
  });
  const members = await prisma.sales.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } });
  const data = { warehouses, members, orders: orders.map(order => ({
    id: order.id, reference: order.referenceNumber, invoiceNumber: order.invoiceNumber, date: order.date, salesId: order.salesId,
    customer: order.customer?.fullName ?? order.cashCustomerName ?? "Cash customer",
    quantity: order.items.reduce((total, item) => total + item.quantity, 0),
  })) };
  return NextResponse.json({ success: true, data }, { headers: { "Cache-Control": "no-store" } });
}
