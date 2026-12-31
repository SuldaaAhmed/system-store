import { createHash, randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { issueAvailableStock, InsufficientStock } from "@/services/stock-calculation.service";
import { stockConflict } from "@/services/stock-request";

// Incident-specific scope. No generic completed-document editing or quantity changes.
const idField = z.string().trim().min(1).max(128);
const input = z.strictObject({
  reference: idField, itemId: idField, customerId: idField, originalMovementId: idField,
  originalProductId: idField, replacementProductId: idField, quantity: z.number().int(),
  date: z.iso.datetime(), reason: z.string().trim().min(1).max(500),
});
class Conflict extends Error {}
const fail = (message: string, status: number) => NextResponse.json({ success: false, message }, { status });

export const incidentId = "cmxlrkg290007o4vc9tkqbc68";
const expected = {
  reference: "SOUT-00024",
  itemId: "cmxlrkhg40008o4vc4vov7lc5",
  originalMovementId: "cmxlrknfa000ao4vceeg4hr7r",
  originalProductId: "cmxgo1otz005iawvcl29y312f",
  replacementProductId: "cmxgo03jb005cawvc3tqndnrw",
  customerId: "cmxlnaxt3000ddovclfw9gn6t",
  date: "2026-12-13T11:31:50.584Z",
  quantity: 25,
} as const;

// Internal transaction for the authorized route. No HTTP handler is exported here.
export async function correctIncident(actor: string, id: string, requestKey: string | null, payload: unknown) {
  const key = z.uuid().safeParse(requestKey);
  const parsed = input.safeParse(payload);
  if (!key.success || !parsed.success) {
    return fail("A UUID request key and the exact original transaction details are required.", 400);
  }
  const body = parsed.data;
  const requestId = key.data.toLowerCase();
  const requestHash = createHash("sha256").update(JSON.stringify([actor, id, body])).digest("hex");
  try {
    const result = await prisma.$transaction(async tx => {
      const prior = await tx.stockOutCorrection.findUnique({ where: { requestId } });
      if (prior) {
        if (prior.requestHash !== requestHash) throw new Conflict("Request key already used with different details.");
        return { correctionId: prior.id, replay: true };
      }
      if (id !== incidentId || (Object.keys(expected) as (keyof typeof expected)[])
          .some(field => body[field] !== expected[field])) {
        throw new Conflict("Request does not match the verified incident.");
      }
      const issue = await tx.stockOut.findUnique({
        where: { id }, include: { items: { include: { product: true } } },
      });
      if (!issue || issue.type !== "CUSTOMER" || issue.status !== "COMPLETED" || issue.transferStatus ||
          issue.referenceNumber !== body.reference || issue.customerId !== body.customerId ||
          issue.date.toISOString() !== body.date || issue.destinationWarehouseId !== null ||
          (issue.sourceWarehouseId ?? "default-warehouse") !== "default-warehouse") {
        throw new Conflict("The original completed customer issue does not match.");
      }
      const item = issue.items.find(row => row.id === body.itemId);
      const tello = await tx.product.findUnique({ where: { id: body.replacementProductId } });
      if (!item || item.bonusQuantity || item.productId !== body.originalProductId || item.quantity !== body.quantity ||
          item.product.name !== "Shabeel 25kg" || item.product.unit.trim().toLowerCase() !== "bag" ||
          tello?.name !== "Tello" || tello.status !== "ACTIVE" || tello.unit.trim().toLowerCase() !== "box" ||
          issue.items.some(row => row.productId === tello.id)) {
        throw new Conflict("Check original Shabeel 25kg line, Tello identity, unit and existing items.");
      }
      const original = await tx.stockMovement.findUnique({ where: { id: body.originalMovementId } });
      if (!original || original.referenceType !== "STOCK_OUT" || original.referenceId !== id ||
          original.productId !== item.productId || original.warehouseId !== "default-warehouse" ||
          original.direction !== "OUT" || original.movementType !== "STOCK_OUT" ||
          original.quantity !== item.quantity || original.stockBefore - original.stockAfter !== item.quantity) {
        throw new Conflict("The original Shabeel 25kg issue movement does not reconcile.");
      }
      const linkedHold = await tx.activityLog.findFirst({ where: {
        referenceType: "RESERVATION", newData: { path: ["stockOutId"], equals: id },
      } });
      if (linkedHold || /^Completed from reservation\b/i.test(issue.note ?? "") ||
          /^Reservation\s+RES-/i.test(item.note ?? "") || /^Completed reservation\b/i.test(original.note ?? "")) {
        throw new Conflict("Reservation-linked issues require separate review.");
      }
      // Claim the exact line. A competing transaction must abort or observe the changed product.
      const changed = await tx.stockOutItem.updateMany({
        where: { id: item.id, stockOutId: id, productId: item.productId, quantity: item.quantity },
        data: { productId: tello.id },
      });
      if (changed.count !== 1) throw new Conflict("Stock Out item changed.");
      const issued = await issueAvailableStock(tx, tello.id, item.quantity);
      const shabeel = await tx.inventory.update({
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
        stockBefore: shabeel.currentQuantity - item.quantity, stockAfter: shabeel.currentQuantity,
        note: "Reverse incorrect Shabeel 25kg issue for " + issue.referenceNumber + ". " + body.reason,
      } });
      const replacement = await tx.stockMovement.create({ data: {
        ...shared, ...issued, productId: tello.id, movementType: "STOCK_OUT", direction: "OUT",
        note: "Corrected Tello issue for " + issue.referenceNumber + ". " + body.reason,
      } });
      const snapshot = {
        stockOutId: id, reference: issue.referenceNumber, status: issue.status, date: issue.date.toISOString(),
        customerId: issue.customerId, recordedById: issue.recordedById, itemId: item.id,
        warehouseId: original.warehouseId, itemCreatedAt: item.createdAt.toISOString(), note: item.note, unit: item.product.unit,
        quantity: item.quantity, productId: item.productId, name: item.product.name, movementId: original.id,
      };
      const audit = await tx.activityLog.create({ data: {
        action: "UPDATE", module: "STOCK_OUT", userId: actor, referenceType: "STOCK_OUT", referenceId: id,
        description: "Corrected " + issue.referenceNumber + " from 25 bags of Shabeel 25kg to 25 boxes of Tello. " + body.reason,
        oldData: snapshot,
        newData: { ...snapshot, productId: tello.id, name: tello.name, unit: tello.unit, movementId: replacement.id,
          correctionId, reason: body.reason, originalMovementId: original.id, reversalId: reversal.id,
          shabeelBefore: reversal.stockBefore, shabeelAfter: reversal.stockAfter,
          telloBefore: issued.stockBefore, telloAfter: issued.stockAfter },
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
    if (error instanceof InsufficientStock) return fail("Insufficient available Tello after reservations.", 409);
    const conflict = stockConflict(error);
    if (conflict) return conflict;
    console.error("Stock Out correction rolled back", error instanceof Error ? error.name : "Unknown error");
    return fail("Correction failed. Check the original request ID before retrying.", 500);
  }
}
