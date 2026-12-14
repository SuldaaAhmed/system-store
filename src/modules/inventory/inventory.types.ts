import type { Prisma } from "@prisma/client";

export interface InventoryListQuery {
  page?: number;
  limit?: number;
  search?: string;
  categoryId?: string;
  status?: "ACTIVE" | "INACTIVE";
  lowStock?: boolean;
  outOfStock?: boolean;
}

export interface InventoryHistoryQuery {
  page?: number;
  limit?: number;
  productId?: string;
  movementType?: Prisma.StockMovementWhereInput["movementType"];
  direction?: Prisma.StockMovementWhereInput["direction"];
  startDate?: Date;
  endDate?: Date;
}

/**
 * Inventory record with related product and category.
 */
export type InventoryRecord = Prisma.InventoryGetPayload<{
  include: {
    product: {
      include: {
        category: {
          select: {
            id: true;
            name: true;
          };
        };
      };
    };
  };
}>;

/**
 * Stock movement record with related product.
 */
export type InventoryHistoryRecord = Prisma.StockMovementGetPayload<{
  include: {
    product: {
      select: {
        id: true;
        name: true;
        unit: true;
      };
    };
  };
}>;

/**
 * Inventory stock status.
 */
export type InventoryStockStatus =
  | "IN_STOCK"
  | "LOW_STOCK"
  | "OUT_OF_STOCK";