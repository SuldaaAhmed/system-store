import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permission-guard";
import { lockInvoice } from "@/services/invoice-group";
import { fail, success } from "@/services/pod";

export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const auth = await requirePermission(request, "pod.manage");
  if (auth.response || !auth.user) return auth.response;
  const parsed = z.object({
    updatedAt: z.iso.datetime(), ready: z.boolean(),
    reason: z.string().trim().min(3).max(500),
  }).strict().safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail("Confirm completion or enter a reopening reason.");
  const { id } = await context.params;
  try {
    await prisma.$transaction(async tx => {
      const selected = await tx.delivery.findUniqueOrThrow({ where: { id } });
      if (!selected.invoiceGroupId) throw new Error("Assign this invoice to an Invoice Officer first.");
      const group = await lockInvoice(tx, selected.invoiceGroupId);
      if (group.updatedAt.toISOString() !== parsed.data.updatedAt) throw new Error("Invoice changed. Reload before confirming.");
      const deliveries = await tx.delivery.findMany({ where: { invoiceGroupId: group.id }, include: { pod: true, invoiceOfficer: { include: { user: true } } } });
      if (deliveries.some(delivery => delivery.pod)) throw new Error("Signed invoices cannot be reopened.");
      if (parsed.data.ready && (!deliveries.length || deliveries.some(delivery =>
        delivery.status !== "DELIVERED" || !delivery.invoiceOfficer?.active || delivery.invoiceOfficer.user.status !== "ACTIVE" ||
        delivery.invoiceOfficerId !== deliveries[0].invoiceOfficerId
      ))) throw new Error("Deliver every shipment and assign the same active Invoice Officer before requesting a signature.");
      await tx.invoiceGroup.update({ where: { id: group.id }, data: { readyAt: parsed.data.ready ? new Date() : null } });
      await tx.activityLog.create({ data: {
        userId: auth.user!.id, action: "UPDATE", module: "DELIVERIES", referenceType: "DELIVERY", referenceId: id,
        description: (parsed.data.ready ? "Invoice ready for signature: " : "Invoice reopened: ") + parsed.data.reason,
        oldData: { readyAt: group.readyAt?.toISOString() ?? null }, newData: { ready: parsed.data.ready },
      } });
    }, { isolationLevel: "Serializable" });
    return success({ id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to update invoice.", 409);
  }
}
