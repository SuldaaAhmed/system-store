import type { BaseEntity } from '@/types/common.types';
import type { ListParams } from '@/types/api.types';

export interface Delivery extends BaseEntity {
  id: string;
  customerName: string;
  customerPhone: string | null;
  address: string;
  status: string;
  deliveryStaffId: string | null;
  deliveryStaffName?: string | null;
  scheduledDate: string | null;
  notes: string | null;
  referenceNumber?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateDeliveryInput {
  customerName: string;
  customerPhone?: string | null;
  address: string;
  status?: string;
  deliveryStaffId?: string | null;
  scheduledDate?: string | null;
  notes?: string | null;
}

export type UpdateDeliveryInput = Partial<CreateDeliveryInput>;

export type DeliveryListParams = ListParams;

export interface DeliveryStaff {
  id: string;
  name: string;
  phone: string;
  email?: string | null;
  vehicleNumber?: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface DeliveryStatusPayload {
  status: string;
  notes?: string;
}
