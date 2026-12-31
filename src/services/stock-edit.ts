import { requireDraftInvoice, joinInvoice } from "./invoice-group";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permission-guard";
import { getStockBalance } from "./stock-calculation.service";
import { incidentId } from "@/app/api/v1/stock-out/[id]/corrections/incident";

const schema = z.object({
  updatedAt: z.iso.datetime(),
  stockReturnConfirmed: z.boolean().optional(),
  reason: z.string().trim().min(3).max(500),
  customerId: z.string().min(1).nullable(),
  items: z.array(z.object({
    id: z.string().min(1), productId: z.string().min(1),
    quantity: z.number().int().positive().max(2147483647),
    bonusQuantity: z.number().int().nonnegative().max(2147483647).optional(),
    bonusReason: z.string().trim().max(500).nullable().optional()
  }).strict()).min(1).max(100)
}).strict();
class Conflict extends Error {}
const fail = (message: string, status = 409) => NextResponse.json({ success: false, message }, { status });
const stale = "Record changed. Reload before editing.";
const warehouseId = "default-warehouse";

export function stockEdit(kind: "STOCK_IN" | "STOCK_OUT") {
  return async (request: NextRequest, context: { params: Promise<{ id: string }> }) => {
    const auth = await requirePermission(request, kind.toLowerCase() + ".update");
    if (auth.response || !auth.user) return auth.response;
    const userId = auth.user.id;
    const { id } = await context.params;
    const input = schema.safeParse(await request.json().catch(() => null));
    if (!input.success) return fail("Check the reason, customer and whole quantities.", 400);
    const { items, customerId, reason, updatedAt } = input.data;
    const incoming = kind === "STOCK_IN";
    try {
      await prisma.$transaction(async tx => {
        const receipt = incoming ? await tx.stockIn.findUnique({ where: { id }, include: { items: true } }) : null;
        const issue = incoming ? null : await tx.stockOut.findUnique({ where: { id }, include: {
          items: { include: { itemCorrection: true } }, delivery: true, receipts:{select:{id:true}}
        } });
        if (issue?.delivery) {
          await requireDraftInvoice(tx, issue.delivery.id);
          if (customerId !== issue.customerId && issue.delivery.invoiceGroupId) {
            const groupId = await joinInvoice(tx, issue.delivery.invoiceOfficerId ?? undefined, issue.invoiceNumber, customerId, issue.cashCustomerName);
            await tx.delivery.update({ where: { id: issue.delivery.id }, data: { invoiceGroupId: groupId ?? null } });
          }
        }
        const doc = receipt ?? issue;
        if (!doc || doc.updatedAt.toISOString() !== updatedAt) throw new Conflict(stale);
        if (receipt?.dispatchedTransferId || (receipt?.type === "TRANSFER_IN" && !receipt.receiptRequestId))
          throw new Conflict("Paired warehouse receipts require a separate review.");
        if (receipt?.items.some(i => i.damagedQuantity || i.missingQuantity))
          throw new Conflict("Reconcile damaged and missing units before changing the receipt.");
        if (issue && (issue.receipts.length || issue.destinationWarehouseId ||
          (issue.type === "TRANSFER_OUT" && (issue.sourceWarehouseId !== warehouseId || issue.transferStatus !== "DISPATCHED"))))
          throw new Conflict("Paired warehouse transfers require a separate review.");
        const links = issue ? await tx.activityLog.findMany({where:{module:"RESERVATION",newData:{path:["stockOutId"],equals:id}}}) : [];
        const linkedIds = [...new Set(links.map(log=>log.referenceId))];
        if (linkedIds.length > 1 || (links.length && !linkedIds[0])) throw new Conflict("Ambiguous reservation link.");
        const linked = linkedIds[0] ? await tx.reservation.findUnique({where:{id:linkedIds[0]},include:{items:true}}) : null;
        if (linkedIds.length && (!linked || linked.status !== "COMPLETED" || linked.customerId !== issue?.customerId ||
          linked.items.length !== issue.items.length || !linked.items.every(r => issue.items.some(i=>i.productId===r.productId && i.quantity===r.quantity))))
          throw new Conflict("Reservation and issue do not agree.");
        if (linked) {
          const permission = await requirePermission(request,"reservations.update");
          if (permission.response) throw new Conflict("Reservation update permission required.");
        }
        if (issue && (id === incidentId ||
          issue.status !== "COMPLETED" || issue.items.some(i => i.itemCorrection) ||
          issue.delivery && issue.delivery.status !== "ON_DELIVERY" && !(auth.user.role?.isSystem && auth.user.role.name === "Super Admin")))
          throw new Conflict("Linked, delivered or protected issues require a separate review.");
        const original = doc.items.map(i => ({ id: i.id, productId: i.productId,
          quantity: "quantity" in i ? i.quantity : i.receivedQuantity, ...("bonusQuantity" in i ? { bonusQuantity: i.bonusQuantity, bonusReason: i.bonusReason } : {}) }));
        if (items.length !== original.length || new Set(items.map(i => i.id)).size !== items.length ||
          new Set(items.map(i => i.productId)).size !== items.length ||
          original.some(i => !items.some(j => j.id === i.id))) throw new Conflict("Keep each line once and use distinct products.");
        if (customerId !== doc.customerId && (!customerId || !["CUSTOMER","CUSTOMER_RETURN"].includes(doc.type) ||
          !await tx.customer.findFirst({ where: { id: customerId, status: "ACTIVE" } })))
          throw new Conflict("Select an active registered customer for a customer transaction.");
        const bonusChanges = new Map<string, { bonusQuantity: number; bonusReason: string | null }>();
        let bonusChanged = false;
        for (const line of items) {
          const old = issue?.items.find(i => i.id === line.id);
          const bonusQuantity = line.bonusQuantity ?? old?.bonusQuantity ?? 0;
          const bonusReason = bonusQuantity ? (line.bonusReason ?? old?.bonusReason ?? null) : null;
          if (bonusQuantity && (!issue || !["CUSTOMER", "CASH_CUSTOMER"].includes(issue.type) || linked || bonusQuantity >= line.quantity || !bonusReason))
            throw new Conflict("Bonus requires a customer sale, a positive sale quantity and a reason.");
          if (old && (bonusQuantity !== old.bonusQuantity || bonusReason !== old.bonusReason)) bonusChanged = true;
          bonusChanges.set(line.id, { bonusQuantity, bonusReason });
        }
        const deltas = new Map<string, number>();
        const sign = incoming ? 1 : -1;
        for (const old of original) {
          const line = items.find(i => i.id === old.id)!;
          if (line.productId !== old.productId && original.some(i => i.productId === line.productId))
            throw new Conflict("Cannot exchange products between existing lines.");
          if (receipt?.type === "OPENING_BALANCE" && line.productId !== old.productId &&
              await tx.stockMovement.findFirst({where:{warehouseId,productId:line.productId}}))
            throw new Conflict("An opening balance cannot be moved to a product with existing movements.");
          deltas.set(old.productId, -sign * old.quantity);
          deltas.set(line.productId, (deltas.get(line.productId) ?? 0) + sign * line.quantity);
        }
        const changes = [...deltas].filter(([,delta]) => delta !== 0).sort();
        if (issue && changes.some(([, delta]) => delta > 0) && (bonusChanged || issue.items.some(i => i.bonusQuantity)) && !input.data.stockReturnConfirmed)
          throw new Conflict("Confirm that the units being restored are physically in the warehouse.");
        if (!changes.length && !bonusChanged && customerId === doc.customerId) throw new Conflict("No changes to save.");
        const history = await tx.stockMovement.findMany({ where: { referenceId: id, referenceType: kind } });
        if (!history.some(m=>m.revision===0) || history.some(m => m.warehouseId !== warehouseId || (!linked && m.note?.startsWith("Completed reservation "))) ||
          original.some(i => history.filter(m => m.productId === i.productId)
            .reduce((sum,m) => sum + (m.direction === "IN" ? m.quantity : -m.quantity), 0) !== sign * i.quantity))
          throw new Conflict("This record needs a movement history review.");
        const where = { id, updatedAt: doc.updatedAt };
        const data = { customerId, updatedAt: new Date(Math.max(Date.now(), doc.updatedAt.getTime()+1)) };
        const claim = incoming ? await tx.stockIn.updateMany({ where, data }) : await tx.stockOut.updateMany({ where, data });
        if (!claim.count) throw new Conflict(stale);
        for (const [productId, delta] of changes) {
          if (!await tx.product.findFirst({ where: { id: productId, status: "ACTIVE" } }))
            throw new Conflict("Only active products can be corrected.");
          if (await tx.stockVerificationItem.findFirst({ where: { productId, verification: {
            status: "APPROVED", approvedAt: { gte: doc.createdAt }
          } } })) throw new Conflict("Stock was counted after posting. Reconcile the count first.");
          if (receipt?.type === "OPENING_BALANCE" && original.some(i=>i.productId===productId) &&
              !items.some(i=>i.productId===productId) && await tx.stockMovement.findFirst({where:{warehouseId,productId,referenceId:{not:id}}}))
            throw new Conflict("This opening balance has later movements.");
          const balance = await getStockBalance(productId, tx, warehouseId);
          if (delta < -balance.availableQuantity) throw new Conflict("Insufficient available stock after reservations.");
          const stockBefore = balance.currentQuantity;
          const stockAfter = stockBefore + delta;
          if (stockAfter > 2147483647) throw new Conflict("Quantity exceeds the stock limit.");
          const change = await tx.inventory.updateMany({ where: { warehouseId, productId, currentQuantity: stockBefore },
            data: { currentQuantity: stockAfter } });
          if (!change.count) throw new Conflict("Inventory missing or changed. Reload before editing.");
          await tx.stockMovement.create({ data: {
            referenceId: id, referenceType: kind, movementType: kind, productId, warehouseId,
            revision: 1 + Math.max(0, ...history.filter(m => m.productId === productId).map(m => m.revision)),
            direction: delta > 0 ? "IN" : "OUT", quantity: Math.abs(delta), stockBefore, stockAfter,
            performedById: userId,
            note: "Correction " + doc.referenceNumber + ": " + reason
          } });
        }
        for (const { id: lineId, productId, quantity } of items) {
          if (incoming) {
            const old = receipt!.items.find(i=>i.id===lineId)!;
            await tx.stockInItem.update({ where:{id:lineId},data:{productId,receivedQuantity:quantity,
              ...(old.expectedQuantity!==null ? {expectedQuantity:quantity} : {})} });
          }
          else await tx.stockOutItem.update({ where: { id: lineId }, data: { productId, quantity, ...bonusChanges.get(lineId)! } });
        }
        if (linked) {
          const updated = await tx.reservation.update({where:{id:linked.id,updatedAt:linked.updatedAt},
            data:{customerId:customerId!,items:{update:original.map(old=>{
              const target=items.find(i=>i.id===old.id)!;
              return {where:{id:linked.items.find(i=>i.productId===old.productId)!.id},
                data:{productId:target.productId,quantity:target.quantity}};
            })}},include:{items:true}});
          await tx.activityLog.create({data:{userId,module:"RESERVATION",action:"UPDATE",referenceType:"RESERVATION",
            referenceId:linked.id,description:"Corrected via "+doc.referenceNumber+": "+reason,
            oldData:JSON.parse(JSON.stringify(linked)),newData:JSON.parse(JSON.stringify(updated))}});
        }
        await tx.activityLog.create({ data: {
          userId, module: kind, action: "UPDATE", referenceType: kind, referenceId: id,
          description: "Corrected " + doc.referenceNumber + ": " + reason,
          oldData: { customerId: doc.customerId, items: original, updatedAt },
          newData: { customerId, items: issue ? items.map(line => ({ ...line, ...bonusChanges.get(line.id) })) : items, reason, stockChanges: Object.fromEntries(changes), updatedAt: data.updatedAt.toISOString() }
        } });
      }, { isolationLevel: "Serializable" });
      return NextResponse.json({ success: true, data: { id } });
    } catch (error) {
      if (error instanceof Error && error.message.startsWith("INVOICE_GROUP:")) return fail(error.message.slice(15));
      if (error instanceof Conflict) return fail(error.message);
      if (["P2034","P2025","P2002"].includes((error as { code?: string }).code ?? "")) return fail(stale);
      console.error("Stock correction failed", error);
      return fail("Unable to save correction.", 500);
    }
  };
}
