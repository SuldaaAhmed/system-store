import type { BaseEntity } from '@/types/common.types';
import type { ListParams } from '@/types/api.types';

export interface StockIn extends BaseEntity {
  id: string;
  type: string;
  productId: string;
  productName?: string | null;
  quantity: number;
  unitCost: number | null;
  supplier: string | null;
  notes: string | null;
  referenceNumber?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateStockInInput {
  type: string;
  productId: string;
  quantity: number;
  unitCost?: number | null;
  supplier?: string | null;
  notes?: string | null;
}

export type UpdateStockInInput = Partial<CreateStockInInput>;

export type StockInListParams = ListParams;

export type StockInType = 'new_stock' | 'customer_return' | 'transfer_in';

export interface StockInPayload {
  productId: string;
  quantity: number;
  unitCost?: number;
  supplier?: string;
  customerId?: string;
  fromBranch?: string;
  notes?: string;
}
