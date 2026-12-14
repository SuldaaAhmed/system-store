
import { prisma } from "@/lib/prisma";

export const dashboardRepository = {
  /**
   * Get dashboard overview statistics.
   */
  overview: async () => {
    const start = new Date();
    start.setHours(0, 0, 0, 0);

    const [
      products,
      categories,
      customers,
      users,
      stock,
      lowStockRows,
      outOfStock,
      stockInToday,
      stockOutToday,
      deliveries,
      recentMovements,
    ] = await Promise.all([
      prisma.product.count({
        where: { status: "ACTIVE" },
      }),

      prisma.category.count({
        where: { status: "ACTIVE" },
      }),

      prisma.customer.count({
        where: { status: "ACTIVE" },
      }),

      prisma.user.count({
        where: { status: "ACTIVE" },
      }),

      prisma.inventory.aggregate({ where: { warehouseId: "default-warehouse" },
        _sum: { currentQuantity: true },
      }),

      prisma.inventory.findMany({
        where: { warehouseId: "default-warehouse",
          currentQuantity: { gt: 0 },
          product: { status: "ACTIVE" },
        },
        select: {
          currentQuantity: true,
          product: {
            select: {
              minimumStock: true,
            },
          },
        },
      }),

      prisma.inventory.count({
        where: { warehouseId: "default-warehouse",
          currentQuantity: 0,
          product: { status: "ACTIVE" },
        },
      }),

      prisma.stockIn.count({
        where: {
          date: { gte: start },
        },
      }),

      prisma.stockOut.count({
        where: {
          date: { gte: start },
        },
      }),

      prisma.delivery.groupBy({
        by: ["status"],
        _count: {
          _all: true,
        },
      }),

      prisma.stockMovement.findMany({ where: { warehouseId: "default-warehouse" },
        take: 10,
        orderBy: {
          performedAt: "desc",
        },
        include: {
          product: {
            select: {
              id: true,
              name: true,
              unit: true,
            },
          },
          performedBy: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      }),
    ]);

    const lowStock = lowStockRows.filter(
      (row) =>
        row.currentQuantity <= row.product.minimumStock
    ).length;

    return {
      products,
      categories,
      customers,
      users,
      totalStockQuantity:
        stock._sum.currentQuantity ?? 0,
      lowStock,
      outOfStock,
      stockInToday,
      stockOutToday,
      deliveries,
      recentMovements,
    };
  },
};
