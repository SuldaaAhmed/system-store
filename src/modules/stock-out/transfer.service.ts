import { invoiceNumber } from "@/services/invoice-number";
import { createHash, randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getStockBalance, getManyStockBalances } from "@/services/stock-calculation.service";
import { recordStockMovement } from "@/services/stock-movement.service";
import { createActivityLog } from "@/services/activity-log.service";
import { createDamageRecord } from "@/modules/damaged-products/damaged-product.service";

export const DEFAULT_WAREHOUSE = "default-warehouse";
export const MAIN_WAREHOUSE = "Main Warehouse";
export type TransferActor = { id: string; role?: { isSystem: boolean; name: string; status: string } | null };

const required = z.string().trim().min(1).max(200);
const note = z.string().trim().max(2000).optional();
const quantity = z.number().int().min(0).max(2147483647);
const common = { requestId: z.uuid(), date: z.iso.datetime({ offset: true }).optional(), note };
const dispatchSchema = z.strictObject({
  ...common,
  destinationStoreName: required,
  reason: note,
  recipientName: required,
  recipientPhone: required,
  recipientPosition: note,
  driverName: required,
  driverPhone: required,
  vehicleRegistration: required,
  vehicleType: note,
  items: z.array(z.strictObject({ productId: required, quantity: quantity.min(1), note })).min(1).max(100),
});
const optionalText = z.string().trim().max(200).optional().transform(value => value || undefined);
const phone = z.string().trim().max(40).regex(/^\+?[\d ()-]+$/).refine(value => /\d/.test(value), "Enter a phone number");
const receiptSchema = z.strictObject({
  ...common,
  sourceStoreName: required,
  senderName: required,
  senderPhone: z.union([phone, z.literal("")]).optional(),
  senderPosition: optionalText,
  dispatchReference: optionalText,
  driverName: required,
  driverPhone: phone,
  vehicleRegistration: required,
  vehicleType: z.enum(["Truck", "Trailer", "Pickup", "Van", "Container Truck", "Other", ""]).optional(),
  invoiceNumber: invoiceNumber.optional(),
  items: z.array(z.strictObject({
    productId: required, expectedQuantity: quantity.optional(), receivedQuantity: quantity,
    damagedQuantity: quantity, missingQuantity: quantity, note,
  })).min(1).max(100),
});

export class TransferError extends Error {
  constructor(message: string, readonly status = 400) { super(message); }
}

// Historical warehouse access remains available for records created by the previous workflow.
export function warehouseScope(actor: TransferActor): Prisma.WarehouseWhereInput {
  if (actor.role?.isSystem && actor.role.name === "Super Admin" && actor.role.status === "ACTIVE") return {};
  return { OR: [{ id: DEFAULT_WAREHOUSE }, { users: { some: { userId: actor.id } } }] };
}

export function transferScope(actor: TransferActor, incoming = false): Prisma.StockOutWhereInput {
  const scope = warehouseScope(actor);
  return incoming
    ? { destinationWarehouse: { is: scope } }
    : { OR: [{ sourceWarehouse: { is: scope } }, { destinationWarehouse: { is: scope } }] };
}

export async function transferOptions(outgoing: boolean) {
  const products = await prisma.product.findMany({
    where: { status: "ACTIVE" },
    select: { id: true, name: true, unit: true, inventory: { select: { currentQuantity: true } } },
    orderBy: { name: "asc" },
  });
  const balances = outgoing ? await getManyStockBalances(products.map(p => p.id)) : [];
  const available = new Map(balances.map(row => [row.productId, row.availableQuantity]));
  return { products: products.map(({ inventory, ...product }) => ({
    ...product,
    availableQuantity: outgoing ? available.get(product.id) ?? 0 : inventory?.currentQuantity ?? 0,
  })) };
}

function prepare<T extends { items: { productId: string }[] }>(input: T) {
  if (new Set(input.items.map(item => item.productId)).size !== input.items.length) {
    throw new TransferError("Each product may appear only once.");
  }
  input.items.sort((a, b) => a.productId.localeCompare(b.productId));
  return createHash("sha256").update(JSON.stringify(input)).digest("hex");
}

function reference(prefix: "TIN" | "TOUT", date: Date) {
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Nairobi", year: "numeric", month: "2-digit", day: "2-digit" })
    .formatToParts(date).filter(part => part.type !== "literal");
  const parts = Object.fromEntries(day.map(part => [part.type, part.value]));
  return `${prefix}-${parts.year.padStart(4, "0")}${parts.month.padStart(2, "0")}${parts.day.padStart(2, "0")}-${randomUUID().slice(0, 8).toUpperCase()}`;
}

async function transaction<T>(run: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await prisma.$transaction(run, { isolationLevel: "Serializable", timeout: 30000 });
    } catch (error) {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError) || !["P2002", "P2034"].includes(error.code)) throw error;
      if (attempt >= 3) throw new TransferError("Stock changed during this operation. Retry with the same request.", 409);
    }
  }
}

async function activeProducts(tx: Prisma.TransactionClient, items: { productId: string }[]) {
  const products = await tx.product.findMany({
    where: { id: { in: items.map(item => item.productId) }, status: "ACTIVE" },
    select: { id: true, name: true },
  });
  if (products.length !== items.length) throw new TransferError("Choose existing active products.");
  return new Map(products.map(product => [product.id, product.name]));
}

export async function dispatchTransfer(actor: TransferActor, body: unknown) {
  const input = dispatchSchema.parse(body);
  const hash = prepare(input);
  return transaction(async tx => {
    const prior = await tx.stockOut.findUnique({ where: { dispatchRequestId: input.requestId } });
    if (prior) {
      if (prior.recordedById !== actor.id || prior.dispatchRequestHash !== hash) {
        throw new TransferError("Dispatch request was already used.", 409);
      }
      return { id: prior.id, referenceNumber: prior.referenceNumber };
    }

    const products = await activeProducts(tx, input.items);
    const date = input.date ? new Date(input.date) : new Date();
    const referenceNumber = reference("TOUT", date);
    const transfer = await tx.stockOut.create({
      data: {
        referenceNumber, transferReference: referenceNumber, type: "TRANSFER_OUT",
        transferStatus: "DISPATCHED", status: "COMPLETED",
        dispatchRequestId: input.requestId, dispatchRequestHash: hash,
        sourceWarehouseId: DEFAULT_WAREHOUSE, destinationStoreName: input.destinationStoreName,
        recordedById: actor.id, date, note: input.note, transferReason: input.reason,
        contactPerson: input.recipientName, phone: input.recipientPhone, recipientPosition: input.recipientPosition,
        driverName: input.driverName, driverPhone: input.driverPhone,
        vehicleRegistration: input.vehicleRegistration, vehicleType: input.vehicleType,
        items: { create: input.items },
      },
      select: { id: true },
    });

    for (const item of input.items) {
      const balance = await getStockBalance(item.productId, tx, DEFAULT_WAREHOUSE);
      if (balance.availableQuantity < item.quantity) {
        throw new TransferError(`Insufficient available stock for ${products.get(item.productId)}. Available: ${balance.availableQuantity}.`, 409);
      }
      await recordStockMovement({
        ...item, warehouseId: DEFAULT_WAREHOUSE, performedAt: date, movementType: "STOCK_OUT",
        direction: "OUT", referenceType: "STOCK_OUT", referenceId: transfer.id, performedById: actor.id,
      }, tx);
    }

    await createActivityLog({
      warehouseId: DEFAULT_WAREHOUSE, userId: actor.id, action: "STOCK_OUT", module: "STOCK_OUT",
      referenceType: "STOCK_OUT", referenceId: transfer.id,
      description: `Dispatched ${referenceNumber} to ${input.destinationStoreName}.`,
    }, tx);
    return { id: transfer.id, referenceNumber };
  });
}

export async function receiveTransfer(actor: TransferActor, body: unknown) {
  const input = receiptSchema.parse(body);
  const hash = prepare(input);
  for (const item of input.items) {
    const accounted = item.receivedQuantity + item.damagedQuantity + item.missingQuantity;
    if (accounted < 1 || accounted > 2147483647) throw new TransferError("Account for a valid positive quantity on every row.");
    if (item.expectedQuantity !== undefined && item.expectedQuantity !== accounted) {
      throw new TransferError("Good, damaged and missing quantities must add up to the expected quantity.");
    }
  }

  return transaction(async tx => {
    const prior = await tx.stockIn.findUnique({ where: { receiptRequestId: input.requestId } });
    if (prior) {
      if (prior.receivedById !== actor.id || prior.receiptRequestHash !== hash) {
        throw new TransferError("Receipt request was already used.", 409);
      }
      return { id: prior.id, referenceNumber: prior.referenceNumber };
    }
    await activeProducts(tx, input.items);
    const date = input.date ? new Date(input.date) : new Date();
    const referenceNumber = reference("TIN", date);
    const receipt = await tx.stockIn.create({
      data: {
        referenceNumber, type: "TRANSFER_IN", transferReference: referenceNumber,
        contactPerson: input.senderName, phone: input.senderPhone || null,
        senderPosition: input.senderPosition, dispatchReference: input.dispatchReference,
        driverName: input.driverName, driverPhone: input.driverPhone,
        vehicleRegistration: input.vehicleRegistration, vehicleType: input.vehicleType || null,
        invoiceNumber: input.invoiceNumber, sourceStoreName: input.sourceStoreName, date, note: input.note, receivedById: actor.id,
        receiptRequestId: input.requestId, receiptRequestHash: hash, items: { create: input.items },
      },
      include: { items: true },
    });

    for (const item of receipt.items) {
      if (item.receivedQuantity) {
        await recordStockMovement({
          productId: item.productId, quantity: item.receivedQuantity,
          warehouseId: DEFAULT_WAREHOUSE, performedAt: date, movementType: "STOCK_IN",
          direction: "IN", referenceType: "STOCK_IN", referenceId: receipt.id,
          performedById: actor.id, note: item.note,
        }, tx);
      }
      if (item.damagedQuantity) {
        await createDamageRecord({
          referenceNumber: `DMG-${randomUUID().toUpperCase()}`,
          productId: item.productId, quantity: item.damagedQuantity,
          reason: "Damaged in transfer", damagedAt: date, recordedById: actor.id, note: item.note,
          warehouseId: DEFAULT_WAREHOUSE, transferReference: referenceNumber,
          sourceStoreName: input.sourceStoreName, transferReceiptItemId: item.id,
        }, tx);
      }
    }

    await createActivityLog({
      warehouseId: DEFAULT_WAREHOUSE, userId: actor.id, action: "STOCK_IN", module: "STOCK_IN",
      referenceType: "STOCK_IN", referenceId: receipt.id,
      description: `Received ${referenceNumber} from ${input.sourceStoreName}.`,
    }, tx);
    return { id: receipt.id, referenceNumber };
  });
}
