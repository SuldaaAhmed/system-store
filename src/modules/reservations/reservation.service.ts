
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { generateReferenceNumber } from "@/lib/reference-number";

import { reservationRepository } from "./reservation.repository";
import {
  validateCreate,
  validateUpdate,
} from "./reservation.validation";

import type {
  ReservationListQuery,
  ReservationItemInput,
} from "./reservation.types";

import {
  reservationInclude,
} from "./reservation.mapper";

type Transaction = Prisma.TransactionClient;

function isExpired(expiresAt: Date | null, now: Date) {
  return expiresAt !== null && expiresAt <= now;
}

/**
 * Lock inventory rows before checking available quantities.
 * This prevents concurrent reservations from claiming the same stock.
 */
async function lockInventoryRows(
  tx: Transaction,
  productIds: string[]
) {
  const ids = [...new Set(productIds)].sort();

  if (ids.length === 0) return;

  await tx.$queryRaw<Array<{ productId: string }>>(
    Prisma.sql`
      SELECT "productId"
      FROM "inventory"
      WHERE "productId" IN (${Prisma.join(ids)})
      ORDER BY "productId"
      FOR UPDATE
    `
  );
}

/**
 * Available = current inventory - quantities held by
 * non-expired ACTIVE reservations.
 */
async function ensureAvailableStock(
  tx: Transaction,
  items: ReservationItemInput[],
  excludeReservationId?: string
) {
  const now = new Date();
  const productIds = items.map((item) => item.productId);

  await lockInventoryRows(tx, productIds);

  const products = await tx.product.findMany({
    where: {
      id: { in: productIds },
      status: "ACTIVE",
    },
    select: {
      id: true,
      name: true,
      inventory: {
        select: {
          currentQuantity: true,
        },
      },
    },
  });

  if (products.length !== productIds.length) {
    throw new Error(
      "One or more active products could not be found."
    );
  }

  const reservedItems = await tx.reservationItem.findMany({
    where: {
      productId: { in: productIds },
      ...(excludeReservationId
        ? {
            reservationId: {
              not: excludeReservationId,
            },
          }
        : {}),
      reservation: {
        is: {
          status: "ACTIVE",
          OR: [
            { expiresAt: null },
            { expiresAt: { gt: now } },
          ],
        },
      },
    },
    select: {
      productId: true,
      quantity: true,
    },
  });

  const reservedByProduct = new Map<string, number>();

  for (const item of reservedItems) {
    reservedByProduct.set(
      item.productId,
      (reservedByProduct.get(item.productId) ?? 0) +
        item.quantity
    );
  }

  const productMap = new Map(
    products.map((product) => [product.id, product])
  );

  for (const item of items) {
    const product = productMap.get(item.productId);

    if (!product) {
      throw new Error("Active product not found.");
    }

    if (!product.inventory) {
      throw new Error(
        `Inventory not found for product: ${product.name}.`
      );
    }

    const currentQuantity =
      product.inventory.currentQuantity;

    const reservedQuantity =
      reservedByProduct.get(item.productId) ?? 0;

    const availableQuantity =
      currentQuantity - reservedQuantity;

    if (item.quantity > availableQuantity) {
      throw new Error(
        `INSUFFICIENT_AVAILABLE_STOCK:${product.name}:${availableQuantity}:${item.quantity}`
      );
    }
  }
}

async function ensureActiveCustomer(
  tx: Transaction,
  customerId: string
) {
  const customer = await tx.customer.findFirst({
    where: {
      id: customerId,
      status: "ACTIVE",
    },
    select: {
      id: true,
      fullName: true,
    },
  });

  if (!customer) {
    throw new Error("Active customer not found.");
  }

  return customer;
}

export const reservationService = {
  list: (query: ReservationListQuery = {}) =>
    reservationRepository.list(query),

  get: (id: string) =>
    reservationRepository.get(id),

  create: async (input: unknown, actorId: string) => {
    const body = validateCreate(input);

    if (!actorId) {
      throw new Error("Authenticated user is required.");
    }

    if (
      body.expiresAt &&
      body.expiresAt <= new Date()
    ) {
      throw new Error(
        "Expiration date must be in the future."
      );
    }

    return prisma.$transaction(
      async (tx) => {
        await ensureActiveCustomer(
          tx,
          body.customerId
        );

        await ensureAvailableStock(
          tx,
          body.items
        );

        const referenceNumber = await generateReferenceNumber("RESERVATION", tx);
        return tx.reservation.create({
          data: {
            referenceNumber,
            customerId: body.customerId,
            reservedAt: body.reservedAt,
            expiresAt: body.expiresAt,
            note: body.note ?? null,
            createdById: actorId,
            items: {
              create: body.items.map((item) => ({
                productId: item.productId,
                quantity: item.quantity,
              })),
            },
          },
          include: reservationInclude,
        });
      },
      {
        isolationLevel:
          Prisma.TransactionIsolationLevel.Serializable,
      }
    );
  },

  update: async (id: string, input: unknown) => {
    const body = validateUpdate(input);

    return prisma.$transaction(
      async (tx) => {
        await tx.$queryRaw(
          Prisma.sql`
            SELECT id
            FROM "reservations"
            WHERE id = ${id}
            FOR UPDATE
          `
        );

        const current = await tx.reservation.findUnique({
          where: { id },
          include: {
            items: {
              select: {
                productId: true,
                quantity: true,
              },
            },
          },
        });

        if (!current) {
          throw new Error("Reservation not found.");
        }

        if (current.status !== "ACTIVE") {
          throw new Error(
            "Only active reservations can be updated."
          );
        }

        if (isExpired(current.expiresAt, new Date())) {
          throw new Error(
            "Expired reservations cannot be updated."
          );
        }

        if (body.customerId) {
          await ensureActiveCustomer(
            tx,
            body.customerId
          );
        }

        const nextItems =
          body.items ?? current.items;

        if (
          body.expiresAt !== undefined &&
          body.expiresAt !== null &&
          body.expiresAt <= new Date()
        ) {
          throw new Error(
            "Expiration date must be in the future."
          );
        }

        if (
          body.expiresAt !== undefined &&
          body.expiresAt !== null &&
          body.expiresAt <= current.reservedAt
        ) {
          throw new Error(
            "Expiration date must be later than reservation date."
          );
        }

        await ensureAvailableStock(
          tx,
          nextItems,
          current.id
        );

        return tx.reservation.update({
          where: { id },
          data: {
            ...(body.customerId !== undefined
              ? { customerId: body.customerId }
              : {}),
            ...(body.expiresAt !== undefined
              ? { expiresAt: body.expiresAt }
              : {}),
            ...(body.note !== undefined
              ? { note: body.note }
              : {}),
            ...(body.items !== undefined
              ? {
                  items: {
                    deleteMany: {},
                    create: body.items.map((item) => ({
                      productId: item.productId,
                      quantity: item.quantity,
                    })),
                  },
                }
              : {}),
          },
          include: reservationInclude,
        });
      },
      {
        isolationLevel:
          Prisma.TransactionIsolationLevel.Serializable,
      }
    );
  },

  cancel: async (id: string) => {
    return prisma.$transaction(
      async (tx) => {
        await tx.$queryRaw(
          Prisma.sql`
            SELECT id
            FROM "reservations"
            WHERE id = ${id}
            FOR UPDATE
          `
        );

        const reservation =
          await tx.reservation.findUnique({
            where: { id },
          });

        if (!reservation) {
          throw new Error("Reservation not found.");
        }

        if (reservation.status !== "ACTIVE") {
          throw new Error(
            "Only active reservations can be cancelled."
          );
        }

        return tx.reservation.update({
          where: { id },
          data: {
            status: "CANCELLED",
          },
          include: reservationInclude,
        });
      },
      {
        isolationLevel:
          Prisma.TransactionIsolationLevel.Serializable,
      }
    );
  },

  complete: async (id: string, actorId: string) => {
    if (!actorId) {
      throw new Error("Authenticated user is required.");
    }

    return prisma.$transaction(
      async (tx) => {
        await tx.$queryRaw(
          Prisma.sql`
            SELECT id
            FROM "reservations"
            WHERE id = ${id}
            FOR UPDATE
          `
        );

        const reservation =
          await tx.reservation.findUnique({
            where: { id },
            include: {
              customer: true,
              items: {
                include: {
                  product: {
                    include: {
                      inventory: true,
                    },
                  },
                },
              },
            },
          });

        if (!reservation) {
          throw new Error("Reservation not found.");
        }

        if (reservation.status !== "ACTIVE") {
          throw new Error(
            "Only active reservations can be completed."
          );
        }

        if (isExpired(reservation.expiresAt, new Date())) {
          throw new Error(
            "This reservation has expired."
          );
        }

        if (reservation.items.length === 0) {
          throw new Error(
            "Reservation has no products."
          );
        }

        if (reservation.customer.status !== "ACTIVE") {
          throw new Error(
            "Reservation customer is inactive."
          );
        }

        const items = reservation.items.map((item) => ({
          productId: item.productId,
          quantity: item.quantity,
        }));

        await ensureAvailableStock(
          tx,
          items,
          reservation.id
        );

        const stockSnapshots = new Map<
          string,
          {
            name: string;
            unit: string;
            before: number;
            quantity: number;
          }
        >();

        for (const item of reservation.items) {
          const product = item.product;

          if (
            product.status !== "ACTIVE" ||
            !product.inventory
          ) {
            throw new Error(
              `Product or inventory unavailable: ${product.name}.`
            );
          }

          const stockBefore =
            product.inventory.currentQuantity;

          const update =
            await tx.inventory.updateMany({
              where: { warehouseId: "default-warehouse",
                productId: item.productId,
                currentQuantity: {
                  gte: item.quantity,
                },
              },
              data: {
                currentQuantity: {
                  decrement: item.quantity,
                },
              },
            });

          if (update.count !== 1) {
            throw new Error(
              "INSUFFICIENT_STOCK_DURING_COMPLETION"
            );
          }

          stockSnapshots.set(item.productId, {
            name: product.name,
            unit: product.unit,
            before: stockBefore,
            quantity: item.quantity,
          });
        }

        const stockOutReference = await generateReferenceNumber("STOCK_OUT", tx);
        const stockOut = await tx.stockOut.create({
          data: {
            referenceNumber: stockOutReference,
            type: "CUSTOMER",
            customerId: reservation.customerId,
            date: new Date(),
            note:
              `Completed from reservation ${reservation.referenceNumber}`,
            recordedById: actorId,
            items: {
              create: reservation.items.map((item) => ({
                productId: item.productId,
                quantity: item.quantity,
              })),
            },
          },
          include: {
            customer: true,
            items: {
              include: {
                product: true,
              },
            },
          },
        });

        for (const item of reservation.items) {
          const snapshot =
            stockSnapshots.get(item.productId)!;

          await tx.stockMovement.create({
            data: {
              productId: item.productId,
              movementType: "STOCK_OUT",
              direction: "OUT",
              quantity: item.quantity,
              stockBefore: snapshot.before,
              stockAfter:
                snapshot.before - item.quantity,
              referenceType: "STOCK_OUT",
              referenceId: stockOut.id,
              performedById: actorId,
              note:
                `Reservation ${reservation.referenceNumber} completed.`,
            },
          });
        }

        await tx.reservation.update({
          where: { id },
          data: {
            status: "COMPLETED",
          },
        });

        await tx.activityLog.create({
          data: {
            userId: actorId,
            action: "STOCK_OUT",
            module: "RESERVATIONS",
            description:
              `Reservation ${reservation.referenceNumber} completed. Stock Out ${stockOut.referenceNumber} created.`,
            referenceType: "RESERVATION",
            referenceId: reservation.id,
          },
        });

        const users = await tx.user.findMany({
          where: {
            status: "ACTIVE",
            role: {
              is: {
                status: "ACTIVE",
                permissions: {
                  some: {
                    permission: {
                      key: "stock_out.read",
                    },
                  },
                },
              },
            },
          },
          select: {
            id: true,
          },
        });

        if (users.length > 0) {
          await tx.notification.createMany({
            data: users.map((user) => ({
              userId: user.id,
              type: "STOCK_OUT",
              title: "Reservation Completed",
              message:
                `Reservation ${reservation.referenceNumber} was completed for ${reservation.customer.fullName}. Stock Out ${stockOut.referenceNumber} was created.`,
              referenceType: "STOCK_OUT",
              referenceId: stockOut.id,
            })),
          });
        }

        return {
          reservation: await tx.reservation.findUnique({
            where: { id },
            include: reservationInclude,
          }),
          stockOut,
        };
      },
      {
        isolationLevel:
          Prisma.TransactionIsolationLevel.Serializable,
      }
    );
  },
};
