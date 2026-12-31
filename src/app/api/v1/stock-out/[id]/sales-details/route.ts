import { requireDraftInvoice, joinInvoice } from "@/services/invoice-group";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permission-guard";
import { InvalidSales, requireActiveSales } from "@/services/sales";
import { stockConflict } from "@/services/stock-request";

const fields = z.object({
  updatedAt: z.iso.datetime(),
  salesId: z.string().min(1).nullable(),
  invoiceNumber: z.string().trim().max(60).nullable().transform(value => value || null),
  reason: z.string().trim().min(3).max(500),
}).strict();
const fail = (message: string, status: number) => NextResponse.json({ success: false, message }, { status });
class CorrectionConflict extends Error {}

export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const auth = await requirePermission(request, "stock_out.update");
  if (auth.response || !auth.user) return auth.response;
  const { id } = await context.params;
  const parsed = fields.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail("Check Sales, invoice number (up to 60 characters) and correction reason.", 400);
  const input = parsed.data;
  const userId = auth.user.id;
  try {
    await prisma.$transaction(async tx => {
      const record = await tx.stockOut.findUnique({
        where: { id },
        select: { type: true, updatedAt: true, salesId: true, invoiceNumber: true, referenceNumber: true },
      });
      if (!record || !["CUSTOMER", "CASH_CUSTOMER"].includes(record.type)) {
        throw new CorrectionConflict("Sales corrections are available for customer orders only.");
      }
      if (record.updatedAt.toISOString() !== input.updatedAt) {
        throw new CorrectionConflict("Record changed. Reload before editing.");
      }
      if (input.salesId !== record.salesId) await requireActiveSales(tx, input.salesId);
      if (input.salesId === record.salesId && input.invoiceNumber === record.invoiceNumber) {
        throw new CorrectionConflict("No changes to save.");
      }
      if (input.invoiceNumber !== record.invoiceNumber) {
        const linked = await tx.delivery.findUnique({ where: { stockOutId: id }, include: { stockOut: true } });
        if (linked) {
          await requireDraftInvoice(tx, linked.id);
          const groupId = await joinInvoice(tx, linked.invoiceOfficerId ?? undefined, input.invoiceNumber, linked.stockOut.customerId, linked.stockOut.cashCustomerName);
          await tx.delivery.update({ where: { id: linked.id }, data: { invoiceGroupId: groupId ?? null } });
        }
      }
      const updated = await tx.stockOut.updateMany({
        where: { id, updatedAt: record.updatedAt },
        data: { salesId: input.salesId, invoiceNumber: input.invoiceNumber },
      });
      if (updated.count !== 1) throw new CorrectionConflict("Record changed. Reload before editing.");
      await tx.activityLog.create({
        data: {
          userId, action: "UPDATE", module: "STOCK_OUT",
          referenceType: "STOCK_OUT", referenceId: id,
          description: "Corrected Sales or invoice on " + record.referenceNumber + ": " + input.reason,
          oldData: { salesId: record.salesId, invoiceNumber: record.invoiceNumber },
          newData: { salesId: input.salesId, invoiceNumber: input.invoiceNumber, reason: input.reason },
        },
      });
    }, { isolationLevel: "Serializable" });
    return NextResponse.json({ success: true, data: { id } });
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("INVOICE_GROUP:")) return fail(error.message.slice(15), 409);
    if (error instanceof InvalidSales) return fail(error.message, 400);
    if (error instanceof CorrectionConflict) return fail(error.message, 409);
    const conflict = stockConflict(error);
    if (conflict) return conflict;
    return fail("Unable to save sales correction.", 500);
  }
}
