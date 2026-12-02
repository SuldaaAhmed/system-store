import { getList, getOne } from "@/lib/api-client";
import { API_ENDPOINTS } from "@/lib/api-endpoints";
import type { ListParams } from "@/types/api.types";
import type {
  InventoryHistoryEntry,
  InventoryItem,
  InventoryOverview,
} from "@/features/inventory/types/inventory.types";

export const inventoryService = {
  list: (params?: ListParams) => getList<InventoryItem>(API_ENDPOINTS.inventory.list, params),

  overview: () => getOne<InventoryOverview>(API_ENDPOINTS.inventory.overview),

  search: (params?: ListParams) =>
    getList<InventoryItem>(API_ENDPOINTS.inventory.search, params),

  getByProduct: (productId: string) =>
    getOne<InventoryItem>(API_ENDPOINTS.inventory.detail(productId)),

  history: (params?: ListParams) =>
    getList<InventoryHistoryEntry>(API_ENDPOINTS.inventory.history, params),

  lowStock: (params?: ListParams) =>
    getList<InventoryItem>(API_ENDPOINTS.inventory.lowStock, params),

  outOfStock: (params?: ListParams) =>
    getList<InventoryItem>(API_ENDPOINTS.inventory.outOfStock, params),
};