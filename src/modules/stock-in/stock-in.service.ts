import { generateModuleReference } from "@/services/reference-generator.service";
import { stockinRepository } from "./stock-in.repository";
import { validateCreate, validateUpdate } from "./stock-in.validation";
import { prisma } from "@/lib/prisma";

export const stockinService = {
  list: (query: any = {}) => stockinRepository.list(query),
  get: (id: string) => stockinRepository.get(id),

  create: async (input: unknown, receivedById: string) => {
    const body = validateCreate(input) as any;
    if (!Array.isArray(body.items) || body.items.length === 0) throw new Error("At least one stock-in item is required.");
    const type = body.type; if (!["NEW_STOCK", "CUSTOMER_RETURN"].includes(type)) throw new Error("Invalid stock-in type.");
    const normalized = body.items.map((x: any) => ({ productId: String(x.productId ?? ""), receivedQuantity: Number(x.receivedQuantity), expectedQuantity: x.expectedQuantity == null ? null : Number(x.expectedQuantity), note: x.note ?? null }));
    if (normalized.some((x: any) => !x.productId || !Number.isSafeInteger(x.receivedQuantity) || x.receivedQuantity <= 0 || (x.expectedQuantity != null && (!Number.isSafeInteger(x.expectedQuantity) || x.expectedQuantity < x.receivedQuantity)))) throw new Error("Invalid product or quantity. Received quantity must be positive and cannot exceed expected quantity.");
    if (new Set(normalized.map((x: any) => x.productId)).size !== normalized.length) throw new Error("Duplicate products are not allowed in one stock-in record.");
    return prisma.$transaction(async (tx) => {
      for (const item of normalized) { const p = await tx.product.findUnique({ where: { id: item.productId }, select: { id: true, status: true } }); if (!p || p.status !== "ACTIVE") throw new Error(`Product ${item.productId} is missing or inactive.`); }
      const record = await tx.stockIn.create({ data: { referenceNumber: await generateModuleReference("stockIn", tx), type, status: "RECEIVED", customerId: body.customerId ?? null, sourceStoreName: body.sourceStoreName ?? null, contactPerson: body.contactPerson ?? null, phone: body.phone ?? null, transferReference: body.transferReference ?? null, date: body.date ? new Date(body.date) : new Date(), note: body.note ?? null, receivedById, items: { create: normalized } }, include: { items: true } });
      for (const item of normalized) {
        const inv = await tx.inventory.upsert({ where: { productId_warehouseId: { productId: item.productId, warehouseId: "default-warehouse" } }, create: { productId: item.productId, currentQuantity: item.receivedQuantity }, update: { currentQuantity: { increment: item.receivedQuantity } } });
        const before = inv.currentQuantity - item.receivedQuantity;
        await tx.stockMovement.create({ data: { productId: item.productId, movementType: "STOCK_IN", direction: "IN", quantity: item.receivedQuantity, stockBefore: before, stockAfter: inv.currentQuantity, referenceType: "STOCK_IN", referenceId: record.id, performedById: receivedById, note: item.note ?? body.note ?? null } });
      }
      return record;
    }, { isolationLevel: "Serializable" });
  },
  update: async () => { throw new Error("Received stock-in records are immutable. Use a separate adjustment for corrections."); },
  remove: async () => { throw new Error("Stock-in records cannot be deleted because they are part of the stock ledger."); },
};
