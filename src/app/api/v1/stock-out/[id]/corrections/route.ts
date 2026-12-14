import { createHash, randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requirePermission } from "@/lib/permission-guard";
import { prisma } from "@/lib/prisma";
import { issueAvailableStock, InsufficientStock } from "@/services/stock-calculation.service";
import { stockConflict } from "@/services/stock-request";

// Incident-specific scope. No generic completed-document editing or quantity changes.
const idField = z.string().trim().min(1).max(128);
const input = z.strictObject({
  reference: idField, itemId: idField, customerId: idField, originalMovementId: idField,
  riceId: idField, pastaId: idField, quantity: z.literal(25),
  date: z.iso.datetime(), reason: z.string().trim().min(1).max(500),
});
class Conflict extends Error {}
const fail = (message: string, status: number) => NextResponse.json({ success: false, message }, { status });

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requirePermission(request, "stock_out.update", { superAdminOnly: true });
  if (auth.response || !auth.user) return auth.response;
  const { id } = await params;
  // No default authorization. Enable only for the independently approved document.
  if (!id || process.env.STOCK_OUT_CORRECTION_APPROVED_ID !== id) return fail("Correction is not enabled for this document.", 403);
  const key = z.uuid().safeParse(request.headers.get("Idempotency-Key"));
  const parsed = input.safeParse(await request.json().catch(() => null));
  if (!key.success || !parsed.success || parsed.data.riceId === parsed.data.pastaId) {
    return fail("A UUID request key and the exact original transaction details are required.", 400);
  }
  const body = parsed.data;
  const actor = auth.user.id;
  const requestId = key.data.toLowerCase();
  const requestHash = createHash("sha256").update(JSON.stringify([actor, id, body])).digest("hex");
  try {
    const result = await prisma.$transaction(async tx => {
      const prior = await tx.stockOutCorrection.findUnique({ where: { requestId } });
      if (prior) {
        if (prior.requestHash !== requestHash) throw new Conflict("Request key already used with different details.");
        return { correctionId: prior.id, replay: true };
      }
      const issue = await tx.stockOut.findUnique({
        where: { id }, include: { items: { include: { product: true } } },
      });
      if (!issue || issue.type !== "CUSTOMER" || issue.status !== "COMPLETED" || issue.transferStatus ||
          issue.referenceNumber !== body.reference || issue.customerId !== body.customerId ||
          issue.date.getTime() !== Date.parse(body.date) || issue.sourceWarehouseId && issue.sourceWarehouseId !== "default-warehouse") {
        throw new Conflict("The original completed customer issue does not match.");
      }
      const item = issue.items.find(row => row.id === body.itemId);
      const pasta = await tx.product.findUnique({ where: { id: body.pastaId } });
      if (!item || item.productId !== body.riceId || item.quantity !== body.quantity ||
          item.product.name.trim().toLowerCase() !== "rice" || pasta?.name.trim().toLowerCase() !== "pasta" ||
          pasta.status !== "ACTIVE" || pasta.unit !== item.product.unit ||
          issue.items.some(row => row.productId === pasta.id)) {
        throw new Conflict("Check original Rice line, Pasta identity, unit and existing items.");
      }
      const original = await tx.stockMovement.findUnique({ where: { id: body.originalMovementId } });
      if (!original || original.referenceType !== "STOCK_OUT" || original.referenceId !== id ||
          original.productId !== item.productId || original.warehouseId !== "default-warehouse" ||
          original.direction !== "OUT" || original.movementType !== "STOCK_OUT" ||
          original.quantity !== item.quantity || original.stockBefore - original.stockAfter !== item.quantity) {
        throw new Conflict("The original Rice issue movement does not reconcile.");
      }
      const linkedHold = await tx.activityLog.findFirst({ where: {
        referenceType: "RESERVATION", newData: { path: ["stockOutId"], equals: id },
      } });
      if (linkedHold) throw new Conflict("Reservation-linked issues require separate review.");
      // Claim the exact line. A competing transaction must abort or observe the changed product.
      const changed = await tx.stockOutItem.updateMany({
        where: { id: item.id, stockOutId: id, productId: item.productId, quantity: item.quantity },
        data: { productId: pasta.id },
      });
      if (changed.count !== 1) throw new Conflict("Stock Out item changed.");
      const issued = await issueAvailableStock(tx, pasta.id, item.quantity);
      const rice = await tx.inventory.update({
        where: { productId_warehouseId: { productId: item.productId, warehouseId: original.warehouseId } },
        data: { currentQuantity: { increment: item.quantity } },
      });
      const correctionId = randomUUID();
      const postedAt = new Date();
      const shared = {
        referenceType: "STOCK_OUT_CORRECTION" as const, referenceId: correctionId,
        quantity: item.quantity, warehouseId: original.warehouseId, performedById: actor, performedAt: postedAt,
      };
      const reversal = await tx.stockMovement.create({ data: {
        ...shared, productId: item.productId, movementType: "ADJUSTMENT_IN", direction: "IN",
        stockBefore: rice.currentQuantity - item.quantity, stockAfter: rice.currentQuantity,
        note: "Reverse incorrect Rice issue for " + issue.referenceNumber + ". " + body.reason,
      } });
      const replacement = await tx.stockMovement.create({ data: {
        ...shared, ...issued, productId: pasta.id, movementType: "STOCK_OUT", direction: "OUT",
        note: "Corrected Pasta issue for " + issue.referenceNumber + ". " + body.reason,
      } });
      const snapshot = {
        stockOutId: id, reference: issue.referenceNumber, status: issue.status, date: issue.date.toISOString(),
        customerId: issue.customerId, recordedById: issue.recordedById, itemId: item.id,
        itemCreatedAt: item.createdAt.toISOString(), note: item.note, unit: item.product.unit,
        quantity: item.quantity, productId: item.productId, name: item.product.name, movementId: original.id,
      };
      const audit = await tx.activityLog.create({ data: {
        action: "UPDATE", module: "STOCK_OUT", userId: actor, referenceType: "STOCK_OUT", referenceId: id,
        description: "Corrected " + issue.referenceNumber + " from 25 Rice to 25 Pasta. " + body.reason,
        oldData: snapshot,
        newData: { ...snapshot, productId: pasta.id, name: pasta.name, movementId: replacement.id,
          correctionId, reason: body.reason, reversalId: reversal.id,
          riceBefore: reversal.stockBefore, riceAfter: reversal.stockAfter,
          pastaBefore: issued.stockBefore, pastaAfter: issued.stockAfter },
      } });
      await tx.stockOutCorrection.create({ data: {
        id: correctionId, requestId, requestHash, postedAt, issueDate: issue.date, reference: issue.referenceNumber,
        reason: body.reason, snapshot, itemId: item.id, originalId: original.id,
        reversalId: reversal.id, replacementId: replacement.id, auditId: audit.id,
      } });
      return { correctionId, replay: false };
    }, { isolationLevel: "Serializable" });
    return NextResponse.json({ success: true, data: result }, { status: result.replay ? 200 : 201 });
  } catch (error) {
    if (error instanceof Conflict) return fail(error.message, 409);
    if (error instanceof InsufficientStock) return fail("Insufficient available Pasta after reservations.", 409);
    const conflict = stockConflict(error);
    if (conflict) return conflict;
    console.error("Stock Out correction rolled back", error instanceof Error ? error.name : "Unknown error");
    return fail("Correction failed. Check the original request ID before retrying.", 500);
  }
}
