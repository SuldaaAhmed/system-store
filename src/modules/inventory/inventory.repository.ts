import { prisma } from "@/lib/prisma";

import type {
  Prisma,
} from "@prisma/client";

import type {
  InventoryListQuery,
  InventoryHistoryQuery,
} from "./inventory.types";

// ==========================================
// SHARED INCLUDE CONFIGURATIONS
// ==========================================

const inventoryInclude = {
  product: {
    include: {
      category: {
        select: {
          id: true,
          name: true,
        },
      },
    },
  },
} satisfies Prisma.InventoryInclude;

const movementInclude = {
  product: {
    select: {
      id: true,
      name: true,
      unit: true,
    },
  },
} satisfies Prisma.StockMovementInclude;

// ==========================================
// INVENTORY REPOSITORY
// ==========================================

export const inventoryRepository = {

  /**
   * List inventory records with pagination and filters.
   */
  async list(query: InventoryListQuery = {}) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const where: Prisma.InventoryWhereInput = {
      product: {
        is: {
          ...(query.search
            ? {
                name: {
                  contains: query.search,
                  mode: "insensitive",
                },
              }
            : {}),

          ...(query.categoryId
            ? {
                categoryId: query.categoryId,
              }
            : {}),

          ...(query.status
            ? {
                status: query.status,
              }
            : {}),
        },
      },
    };

    const [data, total] = await prisma.$transaction([
      prisma.inventory.findMany({
        where: { ...where, warehouseId: "default-warehouse" },
        include: inventoryInclude,
        orderBy: {
          product: {
            name: "asc",
          },
        },
        skip,
        take: limit,
      }),

      prisma.inventory.count({
        where: { ...where, warehouseId: "default-warehouse" },
      }),
    ]);

    return {
      data,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  },

  /**
   * Get inventory by product ID.
   */
  async findByProductId(productId: string) {
    return prisma.inventory.findUnique({
      where: {
        productId_warehouseId: { productId, warehouseId: "default-warehouse" },
      },
      include: inventoryInclude,
    });
  },

  /**
   * Get inventory by inventory ID.
   */
  async findById(id: string) {
    return prisma.inventory.findUnique({
      where: { warehouseId: "default-warehouse",
        id,
      },
      include: inventoryInclude,
    });
  },

  /**
   * Get all active products and their inventory.
   * Used for low stock, out of stock and overview.
   */
  async findAllActiveProducts() {
    return prisma.inventory.findMany({
      where: { warehouseId: "default-warehouse",
        product: {
          is: {
            status: "ACTIVE",
          },
        },
      },
      include: inventoryInclude,
      orderBy: {
        product: {
          name: "asc",
        },
      },
    });
  },

  /**
   * Get stock movement history.
   */
  async history(query: InventoryHistoryQuery = {}) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const where: Prisma.StockMovementWhereInput = {
      ...(query.productId
        ? {
            productId: query.productId,
          }
        : {}),

      ...(query.movementType
        ? {
            movementType: query.movementType,
          }
        : {}),

      ...(query.direction
        ? {
            direction: query.direction,
          }
        : {}),

      ...(query.startDate || query.endDate
        ? {
            performedAt: {
              ...(query.startDate
                ? {
                    gte: query.startDate,
                  }
                : {}),

              ...(query.endDate
                ? {
                    lte: query.endDate,
                  }
                : {}),
            },
          }
        : {}),
    };

    const [data, total] = await prisma.$transaction([
      prisma.stockMovement.findMany({
        where: { ...where, warehouseId: "default-warehouse" },
        include: movementInclude,
        orderBy: {
          performedAt: "desc",
        },
        skip,
        take: limit,
      }),

      prisma.stockMovement.count({
        where: { ...where, warehouseId: "default-warehouse" },
      }),
    ]);

    return {
      data,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  },

  /**
   * Get total current stock quantity.
   */
  async totalQuantity() {
    const result = await prisma.inventory.aggregate({ where: { warehouseId: "default-warehouse" },
      _sum: {
        currentQuantity: true,
      },
    });

    return result._sum.currentQuantity ?? 0;
  },

  /**
   * Count active products.
   */
  async activeProductCount() {
    return prisma.product.count({
      where: {
        status: "ACTIVE",
      },
    });
  },
};