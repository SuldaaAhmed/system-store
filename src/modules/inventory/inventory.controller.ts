import { inventoryService } from "./inventory.service";

import {
  validateInventoryQuery,
  validateHistoryQuery,
  validateId,
} from "./inventory.validation";

export const inventoryController = {
  /**
   * Inventory list.
   */
  async list(query: Record<string, unknown> = {}) {
    const validated =
      validateInventoryQuery(query);

    return inventoryService.list(validated);
  },

  /**
   * Get inventory by product ID.
   */
  async getByProductId(productId: string) {
    const id = validateId(productId);

    return inventoryService.getByProductId(id);
  },

  /**
   * Get inventory by inventory ID.
   */
  async getById(id: string) {
    const inventoryId = validateId(id);

    return inventoryService.getById(inventoryId);
  },

  /**
   * Low stock products.
   */
  async lowStock(query: Record<string, unknown> = {}) {
    const validated =
      validateInventoryQuery(query);

    return inventoryService.lowStock(validated);
  },

  /**
   * Out of stock products.
   */
  async outOfStock(query: Record<string, unknown> = {}) {
    const validated =
      validateInventoryQuery(query);

    return inventoryService.outOfStock(validated);
  },

  /**
   * Stock history.
   */
  async history(query: Record<string, unknown> = {}) {
    const validated =
      validateHistoryQuery(query);

    return inventoryService.history(validated);
  },

  /**
   * Global inventory search.
   */
  async search(
    search: string,
    query: Record<string, unknown> = {}
  ) {
    const validated =
      validateInventoryQuery(query);

    if (!search.trim()) {
      throw new Error("Search keyword is required.");
    }

    return inventoryService.search(search, validated);
  },

  /**
   * Inventory overview.
   */
  async overview() {
    return inventoryService.overview();
  },
};