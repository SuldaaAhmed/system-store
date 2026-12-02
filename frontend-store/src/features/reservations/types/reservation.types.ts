import type { BaseEntity } from '@/types/common.types';
import type { ListParams } from '@/types/api.types';

export interface Reservation extends BaseEntity {
  id: string;
  customerId: string;
  customerName?: string | null;
  productId: string;
  productName?: string | null;
  quantity: number;
  status: string;
  reservedUntil: string | null;
  notes: string | null;
  referenceNumber?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateReservationInput {
  customerId: string;
  productId: string;
  quantity: number;
  status?: string;
  reservedUntil?: string | null;
  notes?: string | null;
}

export type UpdateReservationInput = Partial<CreateReservationInput>;

export type ReservationListParams = ListParams;


