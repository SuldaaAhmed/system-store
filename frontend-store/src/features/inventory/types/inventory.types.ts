import type { BaseEntity } from "@/types/common.types";
import type { ListParams } from "@/types/api.types";

export interface InventoryItem extends BaseEntity {
  productId: string;
  productName: string;
  sku: string;
  categoryName?: string | null;
  quantity: number;
  reservedQuantity: number;
  availableQuantity: number;
  reorderLevel: number;
  unit: string;
  status: string;
  lastRestockedAt?: string | null;
}

export interface InventoryOverview {
  totalProducts: number;
  totalQuantity: number;
  totalValue: number;
  lowStockCount: number;
  outOfStockCount: number;
}

export interface InventoryHistoryEntry {
  id: string;
  productId: string;
  productName?: string;
  type: string;
  referenceNumber: string;
  quantityIn: number;
  quantityOut: number;
  balanceAfter: number;
  notes?: string | null;
  createdBy?: string | null;
  createdAt: string;
}

export type InventoryListParams = ListParams;

export interface InventorySearchParams extends ListParams {
  categoryId?: string;
  status?: string;
}