import type { BaseEntity } from '@/types/common.types';
import type { ListParams } from '@/types/api.types';

export interface Verification extends BaseEntity {
  id: string;
  referenceNumber: string;
  status: string;
  notes: string | null;
  items?: VerificationItem[];
  createdAt: string;
  updatedAt: string;
}

export interface CreateVerificationInput {
  referenceNumber?: string;
  status?: string;
  notes?: string | null;
}

export type UpdateVerificationInput = Partial<CreateVerificationInput>;

export type VerificationListParams = ListParams;

export interface VerificationItem {
  id: string;
  productId: string;
  productName?: string;
  expectedQuantity: number;
  countedQuantity: number;
  difference: number;
  notes?: string | null;
}

export interface VerificationActionPayload {
  notes?: string;
  items?: Array<{ productId: string; countedQuantity: number; notes?: string }>;
}
