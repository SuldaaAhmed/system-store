import { inventoryRepository } from "./inventory.repository";

import {
  validateId,
} from "./inventory.validation";

import {
  mapInventory,
  mapInventoryList,
  mapInventoryHistoryList,
} from "./inventory.mapper";

import type {
  InventoryListQuery,
  InventoryHistoryQuery,
} from "./inventory.types";

// ==========================================
// INVENTORY SERVICE
// ==========================================

export const inventoryService = {

  /**
   * Inventory list with pagination and filters.
   */
  async list(query: InventoryListQuery = {}) {
    const result = await inventoryRepository.list(query);

    let data = mapInventoryList(result.data);

    if (query.lowStock) {
      data = data.filter(
        (item) => item.stockStatus === "LOW_STOCK"
      );
    }

    if (query.outOfStock) {
      data = data.filter(
        (item) => item.stockStatus === "OUT_OF_STOCK"
      );
    }

    return {
      data,
      pagination: result.pagination,
    };
  },

  /**
   * Get inventory for one product.
   */
  async getByProductId(productId: string) {
    const id = validateId(productId);

    const inventory =
      await inventoryRepository.findByProductId(id);

    if (!inventory) {
      throw new Error(
        "Inventory record not found for this product."
      );
    }

    return mapInventory(inventory);
  },

  /**
   * Get inventory using inventory ID.
   */
  async getById(id: string) {
    const inventoryId = validateId(id);

    const inventory =
      await inventoryRepository.findById(inventoryId);

    if (!inventory) {
      throw new Error(
        "Inventory record not found."
      );
    }

    return mapInventory(inventory);
  },

  /**
   * Get low stock products.
   */
  async lowStock(query: InventoryListQuery = {}) {
    const records =
      await inventoryRepository.findAllActiveProducts();

    let data = mapInventoryList(records).filter(
      (item) =>
        item.currentQuantity > 0 &&
        item.minimumStock > 0 &&
        item.currentQuantity <= item.minimumStock
    );

    if (query.search) {
      const search = query.search.toLowerCase();

      data = data.filter((item) =>
        item.product.name.toLowerCase().includes(search)
      );
    }

    if (query.categoryId) {
      data = data.filter(
        (item) =>
          item.product.categoryId === query.categoryId
      );
    }

    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const total = data.length;
    const start = (page - 1) * limit;

    return {
      data: data.slice(start, start + limit),

      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  },

  /**
   * Get out of stock products.
   */
  async outOfStock(query: InventoryListQuery = {}) {
    const records =
      await inventoryRepository.findAllActiveProducts();

    let data = mapInventoryList(records).filter(
      (item) => item.currentQuantity === 0
    );

    if (query.search) {
      const search = query.search.toLowerCase();

      data = data.filter((item) =>
        item.product.name.toLowerCase().includes(search)
      );
    }

    if (query.categoryId) {
      data = data.filter(
        (item) =>
          item.product.categoryId === query.categoryId
      );
    }

    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const total = data.length;
    const start = (page - 1) * limit;

    return {
      data: data.slice(start, start + limit),

      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  },

  /**
   * Stock movement history.
   */
  async history(query: InventoryHistoryQuery = {}) {
    const result =
      await inventoryRepository.history(query);

    return {
      data: mapInventoryHistoryList(result.data),
      pagination: result.pagination,
    };
  },

  /**
   * Global inventory search.
   */
  async search(
    search: string,
    query: InventoryListQuery = {}
  ) {
    const keyword = search.trim();

    if (!keyword) {
      throw new Error(
        "Search keyword is required."
      );
    }

    return inventoryService.list({
      ...query,
      search: keyword,
    });
  },

  /**
   * Inventory overview.
   */
  async overview() {
    const [
      totalQuantity,
      totalActiveProducts,
      records,
    ] = await Promise.all([
      inventoryRepository.totalQuantity(),

      inventoryRepository.activeProductCount(),

      inventoryRepository.findAllActiveProducts(),
    ]);

    const inventory = mapInventoryList(records);

    const lowStockCount = inventory.filter(
      (item) =>
        item.currentQuantity > 0 &&
        item.minimumStock > 0 &&
        item.currentQuantity <= item.minimumStock
    ).length;

    const outOfStockCount = inventory.filter(
      (item) => item.currentQuantity === 0
    ).length;

    const inStockCount = inventory.filter(
      (item) =>
        item.currentQuantity > 0 &&
        (
          item.minimumStock === 0 ||
          item.currentQuantity > item.minimumStock
        )
    ).length;

    return {
      totalActiveProducts,

      totalStockQuantity: totalQuantity,

      inStockProducts: inStockCount,

      lowStockProducts: lowStockCount,

      outOfStockProducts: outOfStockCount,
    };
  },
};