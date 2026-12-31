import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permission-guard";
import { joinInvoice, lockInvoice } from "@/services/invoice-group";
import { fail, success } from "@/services/pod";
export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }) {
 const auth = await requirePermission(request, "pod.manage");
 if (auth.response || !auth.user) return auth.response;
 const parsed = z.object({ officerId: z.string().min(1), updatedAt: z.iso.datetime(), reason: z.string().trim().min(3).max(500) }).safeParse(await request.json().catch(() => null));
 if (!parsed.success) return fail("Choose an officer and enter a reason.");
 const { id } = await context.params;
 try {
   await prisma.$transaction(async tx => {
     const delivery = await tx.delivery.findUnique({ where: { id }, include: { pod: true, stockOut: true } });
     const officer = await tx.invoiceOfficer.findFirst({ where: { id: parsed.data.officerId, active: true, user: { status: "ACTIVE" } } });
     if (!delivery || delivery.pod || !delivery.stockOut.invoiceNumber || !officer) throw new Error("Reload and choose an active officer for an unsigned invoice.");
     if (delivery.invoiceGroupId) {
       const group = await lockInvoice(tx, delivery.invoiceGroupId);
       if (group.updatedAt.toISOString() !== parsed.data.updatedAt) throw new Error("Invoice changed. Reload.");
       const signed = await tx.delivery.findFirst({ where: { invoiceGroupId: group.id, pod: { isNot: null } } });
       if (group.readyAt || signed) throw new Error("Reopen the unsigned invoice before changing its officer.");
       await tx.delivery.updateMany({ where: { invoiceGroupId: group.id }, data: { invoiceOfficerId: officer.id } });
       await tx.invoiceGroup.update({ where: { id: group.id }, data: { updatedAt: new Date() } });
     } else {
       if (delivery.updatedAt.toISOString() !== parsed.data.updatedAt) throw new Error("Delivery changed. Reload.");
       const groupId = await joinInvoice(tx, officer.id, delivery.stockOut.invoiceNumber, delivery.stockOut.customerId, delivery.stockOut.cashCustomerName);
       await tx.delivery.update({ where: { id, updatedAt: delivery.updatedAt }, data: { invoiceOfficerId: officer.id, invoiceGroupId: groupId } });
     }
     await tx.activityLog.create({ data: { userId: auth.user!.id, action: "UPDATE", module: "DELIVERIES", referenceType: "DELIVERY", referenceId: id, description: "Changed invoice officer: " + parsed.data.reason, oldData: { invoiceOfficerId: delivery.invoiceOfficerId }, newData: { invoiceOfficerId: officer.id } } });
   }, { isolationLevel: "Serializable" });
   return success({ id });
 } catch(error) { return fail(error instanceof Error ? error.message : "Reload before assigning.", 409); }
}
