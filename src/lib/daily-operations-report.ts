
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { DEFAULT_WAREHOUSE } from "@/modules/stock-out/transfer.service";

const dayFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Africa/Nairobi",
  dateStyle: "short",
});

export function parseOperationsDate(value: string | null) {
  const date = value ?? dayFormat.format(new Date());

  if (!z.iso.date().safeParse(date).success) return null;

  const start = new Date(`${date}T00:00:00+03:00`);

  return {
    date,
    start,
    end: new Date(start.getTime() + 86400000),
  };
}

const user = {
  select: {
    name: true,
    username: true,
  },
} as const;

const product = {
  select: {
    id: true,
    name: true,
    unit: true,
  },
} as const;

const items = {
  include: { product },
} as const;

const person = (
  value: { name: string | null; username: string | null } | null
) => value?.name ?? value?.username ?? null;

export async function getDailyOperations({
  date,
  start,
  end,
}: NonNullable<ReturnType<typeof parseOperationsDate>>) {
  const day = {
    gte: start,
    lt: end,
  };

  // Use an interactive transaction with a longer timeout.
  // RepeatableRead keeps all five report queries consistent.
  const [
    receipts,
    issues,
    adjustments,
    damages,
    verifications,
  ] = await prisma.$transaction(
    async (tx) => {
      return Promise.all([
        tx.stockIn.findMany({
          where: {
            date: day,
            status: "RECEIVED",
            OR: [
              { dispatchedTransferId: null },
              {
                dispatchedTransfer: {
                  destinationWarehouseId: DEFAULT_WAREHOUSE,
                },
              },
            ],
          },
          include: {
            items,
            receivedBy: user,
          },
          orderBy: [{ date: "desc" }, { id: "asc" }],
        }),

        tx.stockOut.findMany({
          where: {
            date: day,
            AND: [
              {
                OR: [
                  { status: "COMPLETED" },
                  {
                    type: "TRANSFER_OUT",
                    transferStatus: { not: null },
                  },
                ],
              },
              {
                OR: [
                  { sourceWarehouseId: null },
                  { sourceWarehouseId: DEFAULT_WAREHOUSE },
                ],
              },
            ],
          },
          include: {
            items,
            recordedBy: user,
            customer: {
              select: {
                id: true,
                fullName: true,
              },
            },
            delivery: {
              select: {
                status: true,
                deliveredAt: true,
                deliveryStaff: {
                  select: {
                    fullName: true,
                  },
                },
              },
            },
          },
          orderBy: [{ date: "desc" }, { id: "asc" }],
        }),

        tx.adjustment.findMany({
          where: {
            createdAt: day,
          },
          include: {
            items,
            createdBy: user,
            approvedBy: user,
          },
          orderBy: [{ createdAt: "desc" }, { id: "asc" }],
        }),

        tx.damagedProduct.findMany({
          where: {
            damagedAt: day,
            warehouseId: DEFAULT_WAREHOUSE,
          },
          include: {
            product,
            recordedBy: user,
          },
          orderBy: [{ damagedAt: "desc" }, { id: "asc" }],
        }),

        tx.stockVerification.findMany({
          where: {
            verificationDate: day,
          },
          include: {
            items,
            createdBy: user,
            reviewedBy: user,
            approvedBy: user,
          },
          orderBy: [{ verificationDate: "desc" }, { id: "asc" }],
        }),
      ]);
    },
    {
      isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
      maxWait: 10000,
      timeout: 30000,
    }
  );

  type CustomerActivity = {
    id: string;
    name: string;
    total: number;
    products: Map<string, { name: string; quantity: number; bonusQuantity: number }>;
    orders: {
      id: string;
      reference: string;
      staff: string | null;
      status: string | null;
      deliveredAt: Date | null;
    }[];
  };

  const customers = new Map<string, CustomerActivity>();

  for (const order of issues) {
    if (
      order.type !== "CUSTOMER" ||
      !order.customer ||
      !order.items.some((item) => item.quantity > 0)
    ) {
      continue;
    }

    const { id, fullName } = order.customer;

    const customer: CustomerActivity = customers.get(id) ?? {
      id,
      name: fullName,
      total: 0,
      products: new Map(),
      orders: [],
    };

    for (const item of order.items) {
      if (item.quantity <= 0) continue;

      const line = customer.products.get(item.productId) ?? {
        name: item.product.name,
        quantity: 0,
        bonusQuantity: 0,
      };

      line.quantity += item.quantity;
      line.bonusQuantity += item.bonusQuantity;
      customer.total += item.quantity;

      customer.products.set(item.productId, line);
    }

    customer.orders.push({
      id: order.id,
      reference: order.referenceNumber,
      staff: order.delivery?.deliveryStaff.fullName ?? null,
      status: order.delivery?.status ?? null,
      deliveredAt: order.delivery?.deliveredAt ?? null,
    });

    customers.set(id, customer);
  }

  const stockIn = receipts.map((row) => ({
    id: row.id,
    reference: row.referenceNumber,
    date: row.date,
    type: row.type,
    status: row.status,
    actor: person(row.receivedBy),
    context: row.sourceStoreName ?? row.supplierName,
    items: row.items.map((item) => ({
      product: item.product,
      quantity: item.receivedQuantity,
      expected: item.expectedQuantity,
      damaged: item.damagedQuantity,
      missing: item.missingQuantity,
      note: item.note,
    })),
  }));

  const stockOut = issues.map((row) => ({
    id: row.id,
    reference: row.referenceNumber,
    date: row.date,
    type: row.type,
    status: row.transferStatus ?? row.status,
    actor: person(row.recordedBy),
    context:
      row.customer?.fullName ??
      row.cashCustomerName ??
      row.sampleGivenTo ??
      row.destinationStoreName,
    items: row.items.map((item) => ({
      product: item.product,
      quantity: item.quantity,
      bonusQuantity: item.bonusQuantity,
      bonusReason: item.bonusReason,
      note: item.note,
    })),
  }));

  const transfers = [
    ...stockIn.filter((row) => row.type === "TRANSFER_IN"),
    ...stockOut.filter((row) => row.type === "TRANSFER_OUT"),
  ].sort((a, b) => b.date.getTime() - a.date.getTime());

  const total = (rows: { items: { quantity: number }[] }[]) =>
    rows.reduce(
      (sum, row) =>
        sum + row.items.reduce(
          (subtotal, item) => subtotal + item.quantity,
          0
        ),
      0
    );

  return {
    date,

    summary: {
      customers: customers.size,
      stockIn: total(stockIn),
      stockOut: total(stockOut),
      transfers: transfers.length,
      adjustments: adjustments.length,
      damaged: damages.reduce(
        (sum, row) => sum + row.quantity,
        0
      ),
      verifications: verifications.length,
    },

    customers: [...customers.values()]
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((customer) => ({
        ...customer,
        products: [...customer.products.values()].sort(
          (a, b) => a.name.localeCompare(b.name)
        ),
      })),

    stockIn,
    stockOut,
    transfers,

    adjustments: adjustments.map((row) => ({
      id: row.id,
      reference: row.referenceNumber,
      date: row.createdAt,
      type: row.direction,
      status: row.status,
      actor: person(row.createdBy),
      reviewer: person(row.approvedBy),
      context: row.reason,
      items: row.items.map((item) => ({
        product: item.product,
        quantity: item.quantity,
        note: item.note,
      })),
    })),

    damaged: damages.map((row) => ({
      id: row.id,
      reference: row.referenceNumber,
      date: row.damagedAt,
      type: "DAMAGED",
      actor: person(row.recordedBy),
      context: row.reason,
      items: [
        {
          product: row.product,
          quantity: row.quantity,
          note: row.note,
        },
      ],
    })),

    verifications: verifications.map((row) => ({
      id: row.id,
      reference: row.referenceNumber,
      date: row.verificationDate,
      type: "VERIFICATION",
      status: row.status,
      actor: person(row.createdBy),
      reviewer: person(row.approvedBy ?? row.reviewedBy),
      context: row.note,
      items: row.items.map((item) => ({
        product: item.product,
        quantity: item.physicalQuantity,
        expected: item.systemQuantity,
        difference: item.difference,
        note: item.note,
      })),
    })),
  };
}
