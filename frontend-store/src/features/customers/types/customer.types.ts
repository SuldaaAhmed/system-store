import type { BaseEntity } from '@/types/common.types';
import type { ListParams } from '@/types/api.types';

export interface Customer extends BaseEntity {
  id: string;
  name: string;
  email: string | null;
  phone: string;
  address: string | null;
  type: string;
  notes: string | null;
  referenceNumber?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateCustomerInput {
  name: string;
  email?: string | null;
  phone: string;
  address?: string | null;
  type?: string;
  notes?: string | null;
}

export type UpdateCustomerInput = Partial<CreateCustomerInput>;

export type CustomerListParams = ListParams;

export interface CustomerHistoryEntry {
  id: string;
  type: string;
  referenceNumber: string;
  amount: number;
  status: string;
  createdAt: string;
}
