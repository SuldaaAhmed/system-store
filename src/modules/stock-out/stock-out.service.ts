import { invoiceNumber } from "@/services/invoice-number";
import { requireActiveSales } from "@/services/sales";
import { assertAvailableStock } from "@/services/stock-calculation.service";
import { generateModuleReference } from "@/services/reference-generator.service";
import { stockoutRepository } from "./stock-out.repository";
import { validateCreate, validateUpdate } from "./stock-out.validation";
import { prisma } from "@/lib/prisma";

export const stockoutService = {
  list: (query: any = {}) => stockoutRepository.list(query),
  get: (id: string) => stockoutRepository.get(id),

  create: async (input: unknown, recordedById: string) => {
    const body = validateCreate(input) as any;
    if (!Array.isArray(body.items) || body.items.length === 0) throw new Error("At least one stock-out item is required.");
    const type = body.type; if (!["CUSTOMER", "CASH_CUSTOMER", "SAMPLE"].includes(type)) throw new Error("Invalid stock-out type.");
    const items = body.items.map((x: any) => ({ productId: String(x.productId ?? ""), quantity: Number(x.quantity), note: x.note ?? null }));
    if (items.some((x: any) => !x.productId || !Number.isSafeInteger(x.quantity) || x.quantity <= 0)) throw new Error("Each stock-out quantity must be a positive whole number.");
    if (new Set(items.map((x: any) => x.productId)).size !== items.length) throw new Error("Duplicate products are not allowed in one stock-out record.");
    if (type === "CUSTOMER" && !body.customerId) throw new Error("Registered customer is required for CUSTOMER stock out.");
    if (type === "SAMPLE" && (!body.sampleTakenBy || !body.sampleGivenTo)) throw new Error("Sample Taken By and Sample Given To are required.");
    return prisma.$transaction(async (tx) => {
      const salesId = type === "CUSTOMER" || type === "CASH_CUSTOMER" ? await requireActiveSales(tx, body.salesId) : null;
      const products = await tx.product.findMany({ where: { id: { in: items.map((x: any) => x.productId) }, status: "ACTIVE" }, select: { id: true } });
      if (products.length !== items.length) throw new Error("One or more products are missing or inactive.");
      const record = await tx.stockOut.create({ data: { referenceNumber: await generateModuleReference("stockOut", tx), type, salesId, invoiceNumber: salesId ? invoiceNumber.parse(body.invoiceNumber) : null, customerId: body.customerId ?? null, cashCustomerName: body.cashCustomerName ?? null, cashCustomerPhone: body.cashCustomerPhone ?? null, sampleTakenBy: body.sampleTakenBy ?? null, sampleGivenTo: body.sampleGivenTo ?? null, samplePurpose: body.samplePurpose ?? null, destinationStoreName: body.destinationStoreName ?? null, contactPerson: body.contactPerson ?? null, phone: body.phone ?? null, transferReference: body.transferReference ?? null, date: body.date ? new Date(body.date) : new Date(), note: body.note ?? null, recordedById, items: { create: items } } });
      for (const item of items) {
        await assertAvailableStock(item.productId, item.quantity, tx);
        const changed = await tx.inventory.updateMany({ where: { warehouseId: "default-warehouse", productId: item.productId, currentQuantity: { gte: item.quantity } }, data: { currentQuantity: { decrement: item.quantity } } });
        if (changed.count !== 1) throw new Error(`Insufficient stock for product ${item.productId}.`);
        const after = await tx.inventory.findUniqueOrThrow({ where: { productId_warehouseId: { productId: item.productId, warehouseId: "default-warehouse" } }, select: { currentQuantity: true } });
        await tx.stockMovement.create({ data: { productId: item.productId, movementType: "STOCK_OUT", direction: "OUT", quantity: item.quantity, stockBefore: after.currentQuantity + item.quantity, stockAfter: after.currentQuantity, referenceType: "STOCK_OUT", referenceId: record.id, performedById: recordedById, note: item.note ?? body.note ?? null } });
      }
      if (body.deliveryStaffId) {
        const staff = await tx.deliveryStaff.findUnique({ where: { id: body.deliveryStaffId }, select: { id: true, status: true } });
        if (!staff || staff.status !== "ACTIVE") throw new Error("Selected delivery staff is not active.");
        await tx.delivery.create({ data: { referenceNumber: await generateModuleReference("delivery", tx), stockOutId: record.id, deliveryStaffId: staff.id, status: "ON_DELIVERY", note: body.deliveryNote ?? null } });
      }
      return tx.stockOut.findUniqueOrThrow({ where: { id: record.id }, include: { items: true, delivery: true } });
    }, { isolationLevel: "Serializable" });
  },
  update: async () => { throw new Error("Stock-out records are immutable. Use an approved adjustment for corrections."); },
  remove: async () => { throw new Error("Stock-out records cannot be deleted because they are part of the stock ledger."); },
};
