import type { BaseEntity } from '@/types/common.types';
import type { ListParams } from '@/types/api.types';

export interface DamagedProduct extends BaseEntity {
  id: string;
  productId: string;
  productName?: string | null;
  quantity: number;
  reason: string;
  status: string;
  referenceNumber?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateDamagedProductInput {
  productId: string;
  quantity: number;
  reason: string;
  status?: string;
}

export type UpdateDamagedProductInput = Partial<CreateDamagedProductInput>;

export type DamagedProductListParams = ListParams;


