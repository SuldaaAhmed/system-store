import type { BaseEntity } from '@/types/common.types';
import type { ListParams } from '@/types/api.types';

export interface Adjustment extends BaseEntity {
  id: string;
  productId: string;
  productName?: string | null;
  type: "increase" | "decrease";
  quantity: number;
  reason: string;
  status: string;
  referenceNumber?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateAdjustmentInput {
  productId: string;
  type: "increase" | "decrease";
  quantity: number;
  reason: string;
  status?: string;
}

export type UpdateAdjustmentInput = Partial<CreateAdjustmentInput>;

export type AdjustmentListParams = ListParams;

export interface AdjustmentApprovePayload {
  approved: boolean;
  notes?: string;
}
