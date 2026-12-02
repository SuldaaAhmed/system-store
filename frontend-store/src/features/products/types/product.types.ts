import type { BaseEntity } from '@/types/common.types';
import type { ListParams } from '@/types/api.types';

export interface Product extends BaseEntity {
  id: string;
  name: string;
  sku: string;
  barcode: string | null;
  categoryId: string;
  categoryName?: string | null;
  description: string | null;
  unit: string;
  costPrice: number;
  sellingPrice: number;
  quantity: number;
  reorderLevel: number;
  status: string;
  expiryDate: string | null;
  referenceNumber?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateProductInput {
  name: string;
  sku: string;
  barcode?: string | null;
  categoryId: string;
  description?: string | null;
  unit: string;
  costPrice: number;
  sellingPrice: number;
  quantity?: number;
  reorderLevel?: number;
  status?: string;
  expiryDate?: string | null;
}

export type UpdateProductInput = Partial<CreateProductInput>;

export type ProductListParams = ListParams;

export interface ProductStockSummary {
  productId: string;
  quantity: number;
  reservedQuantity: number;
  availableQuantity: number;
  stockStatus: string;
}

export interface ProductHistoryEntry {
  id: string;
  type: string;
  referenceNumber: string;
  quantity: number;
  balanceAfter: number;
  notes?: string | null;
  createdAt: string;
}
