import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export const invoiceLines = {
  pod: true,
  invoiceOfficer: true,
  deliveryStaff: true,
  stockOut: { include: { customer: true, items: { include: { product: true } } } },
} satisfies Prisma.DeliveryInclude;

export function invoiceKey(invoice: string, customerId?: string | null, cashName?: string | null) {
  const customer = customerId ? "customer:" + customerId : "cash:" + (cashName ?? "").trim().toLowerCase();
  if (customer === "cash:") throw new Error("INVOICE_GROUP: Enter a customer name before assigning an invoice.");
  return JSON.stringify([customer, invoice.trim().toUpperCase()]);
}

export async function lockInvoice(tx: Prisma.TransactionClient, groupId: string) {
  await tx.$queryRaw`SELECT id FROM invoice_groups WHERE id = ${groupId} FOR UPDATE`;
  return tx.invoiceGroup.findUniqueOrThrow({ where: { id: groupId } });
}

export async function joinInvoice(
  tx: Prisma.TransactionClient,
  officerId: string | undefined,
  invoice: string | null,
  customerId?: string | null,
  cashName?: string | null,
) {
  if (!invoice || (!officerId && !customerId && !cashName?.trim())) return undefined;
  const signedLegacy = await tx.delivery.findFirst({
    where: {
      invoiceGroupId: null, pod: { isNot: null },
      stockOut: { is: {
        invoiceNumber: { equals: invoice.trim(), mode: "insensitive" },
        ...(customerId ? { customerId } : { customerId: null, cashCustomerName: { equals: cashName?.trim() ?? "", mode: "insensitive" } }),
      } },
    },
  });
  if (signedLegacy) throw new Error("INVOICE_GROUP: This invoice already has a signed POD.");
  const key = invoiceKey(invoice, customerId, cashName);
  const group = await tx.invoiceGroup.upsert({
    where: { key }, create: { key }, update: { updatedAt: new Date() },
  });
  await lockInvoice(tx, group.id);
  if (group.readyAt) throw new Error("INVOICE_GROUP: Invoice is ready for signature. Reopen it before adding a delivery.");
  const deliveries = await tx.delivery.findMany({
    where: { invoiceGroupId: group.id }, select: { invoiceOfficerId: true, pod: { select: { id: true } } },
  });
  if (deliveries.some(delivery => delivery.pod)) throw new Error("INVOICE_GROUP: Signed invoice cannot receive more deliveries.");
  if (officerId && deliveries.some(delivery => delivery.invoiceOfficerId && delivery.invoiceOfficerId !== officerId)) {
    throw new Error("INVOICE_GROUP: Use the same Invoice Officer for all deliveries on this invoice.");
  }
  if (officerId) await tx.delivery.updateMany({ where: { invoiceGroupId: group.id, invoiceOfficerId: null }, data: { invoiceOfficerId: officerId } });
  return group.id;
}

export async function invoiceView(deliveryId: string) {
  const selected = await prisma.delivery.findUnique({ where: { id: deliveryId }, include: invoiceLines });
  if (!selected) return null;
  const group = selected.invoiceGroupId ? await prisma.invoiceGroup.findUnique({
    where: { id: selected.invoiceGroupId },
    include: { deliveries: { include: invoiceLines, orderBy: [{ createdAt: "asc" }, { id: "asc" }] } },
  }) : null;
  return summarizeInvoice(selected, group?.deliveries ?? [selected], group);
}

type InvoiceDelivery = Prisma.DeliveryGetPayload<{ include: typeof invoiceLines }>;

export function summarizeInvoice(
  selected: InvoiceDelivery,
  deliveries: InvoiceDelivery[],
  group: { updatedAt: Date; readyAt: Date | null } | null,
) {
  const first = deliveries[0];
  const signed = deliveries.find(delivery => delivery.pod);
  const items = new Map<string, (typeof first.stockOut.items)[number]>();
  for (const delivery of deliveries) {
    for (const item of delivery.stockOut.items) {
      const existing = items.get(item.productId);
      items.set(item.productId, { ...item, quantity: (existing?.quantity ?? 0) + item.quantity, bonusQuantity: (existing?.bonusQuantity ?? 0) + item.bonusQuantity, bonusReason: [...new Set([existing?.bonusReason, item.bonusReason].filter(Boolean))].join("; ") || null });
    }
  }
  const total = deliveries.reduce((sum, delivery) => sum + delivery.stockOut.items.reduce((qty, item) => qty + item.quantity, 0), 0);
  const deliveredQuantity = deliveries.filter(delivery => delivery.status === "DELIVERED").reduce(
    (sum, delivery) => sum + delivery.stockOut.items.reduce((qty, item) => qty + item.quantity, 0), 0,
  );
  return {
    ...first,
    id: selected.id,
    customerKey: first.stockOut.customerId ? "customer:" + first.stockOut.customerId : "cash:" + (first.stockOut.cashCustomerName ?? "").trim().toLowerCase(),
    stockOutDates: deliveries.map(delivery => delivery.stockOut.date),
    pod: signed?.pod ?? null,
    updatedAt: group?.updatedAt ?? selected.updatedAt,
    readyAt: group?.readyAt ?? null,
    legacy: !group,
    status: deliveredQuantity === total ? "DELIVERED" : deliveries.some(delivery => delivery.status === "ON_DELIVERY") ? "ON_DELIVERY" : "NOT_DELIVERED",
    stockOut: { ...first.stockOut, items: [...items.values()] },
    deliveries: deliveries.map(delivery => ({
      id: delivery.id, referenceNumber: delivery.referenceNumber, driver: delivery.deliveryStaff.fullName,
      quantity: delivery.stockOut.items.reduce((sum, item) => sum + item.quantity, 0),
      status: delivery.status, pickedUpAt: delivery.pickedUpAt,
    })),
    totalQuantity: total, deliveredQuantity,
  };
}

export async function requireDraftInvoice(tx: Prisma.TransactionClient, deliveryId: string) {
  const delivery = await tx.delivery.findUnique({ where: { id: deliveryId }, include: { pod: true } });
  if (delivery?.pod) throw new Error("INVOICE_GROUP: Signed invoice cannot be changed.");
  if (delivery?.invoiceGroupId) {
    const group = await lockInvoice(tx, delivery.invoiceGroupId);
    if (group.readyAt) throw new Error("INVOICE_GROUP: Invoice is ready for signature. Reopen it before making corrections.");
    await tx.invoiceGroup.update({ where: { id: group.id }, data: { updatedAt: new Date() } });
  }
  return delivery;
}
