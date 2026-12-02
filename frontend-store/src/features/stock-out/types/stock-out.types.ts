import type { BaseEntity } from '@/types/common.types';
import type { ListParams } from '@/types/api.types';

export interface StockOut extends BaseEntity {
  id: string;
  type: string;
  productId: string;
  productName?: string | null;
  quantity: number;
  unitPrice: number | null;
  customerId: string | null;
  customerName?: string | null;
  notes: string | null;
  referenceNumber?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateStockOutInput {
  type: string;
  productId: string;
  quantity: number;
  unitPrice?: number | null;
  customerId?: string | null;
  notes?: string | null;
}

export type UpdateStockOutInput = Partial<CreateStockOutInput>;

export type StockOutListParams = ListParams;

export type StockOutType = 'customer' | 'cash_customer' | 'sample' | 'transfer_out';

export interface StockOutPayload {
  productId: string;
  quantity: number;
  unitPrice?: number;
  customerId?: string;
  deliveryStaffId?: string;
  notes?: string;
}
