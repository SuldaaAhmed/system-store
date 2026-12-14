import type {
  InventoryRecord,
  InventoryHistoryRecord,
  InventoryStockStatus,
} from "./inventory.types";

// ==========================================
// MAP SINGLE INVENTORY
// ==========================================

export function mapInventory(inventory: InventoryRecord) {
  const minimumStock = inventory.product.minimumStock;
  const currentQuantity = inventory.currentQuantity;

  let stockStatus: InventoryStockStatus;

  if (currentQuantity === 0) {
    stockStatus = "OUT_OF_STOCK";
  } else if (
    minimumStock > 0 &&
    currentQuantity <= minimumStock
  ) {
    stockStatus = "LOW_STOCK";
  } else {
    stockStatus = "IN_STOCK";
  }

  return {
    id: inventory.id,
    productId: inventory.productId,

    product: {
      id: inventory.product.id,
      name: inventory.product.name,
      categoryId: inventory.product.categoryId,
      category: inventory.product.category,
      unit: inventory.product.unit,
      minimumStock,
      status: inventory.product.status,
    },

    currentQuantity,
    minimumStock,
    stockStatus,
    updatedAt: inventory.updatedAt,
  };
}

// ==========================================
// MAP INVENTORY LIST
// ==========================================

export function mapInventoryList(
  inventory: InventoryRecord[]
) {
  return inventory.map(mapInventory);
}

// ==========================================
// MAP SINGLE STOCK MOVEMENT
// ==========================================

export function mapInventoryHistory(
  movement: InventoryHistoryRecord
) {
  return {
    id: movement.id,

    productId: movement.productId,

    product: movement.product ?? null,

    movementType: movement.movementType,

    direction: movement.direction,

    quantity: movement.quantity,

    stockBefore: movement.stockBefore,

    stockAfter: movement.stockAfter,

    referenceType: movement.referenceType,

    referenceId: movement.referenceId,

    performedAt: movement.performedAt,

    note: movement.note,
  };
}

// ==========================================
// MAP STOCK MOVEMENT LIST
// ==========================================

export function mapInventoryHistoryList(
  movements: InventoryHistoryRecord[]
) {
  return movements.map(mapInventoryHistory);
}