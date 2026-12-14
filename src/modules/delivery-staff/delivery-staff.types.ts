
import type { PageQuery, PageResult } from "@/modules/module-kit";

export type DeliveryStaffId = string;

export type DeliveryStaffStatus = "ACTIVE" | "INACTIVE";

export type DeliveryStaffListQuery = PageQuery;

export type DeliveryStaffPage<T = unknown> = PageResult<T>;

export type DeliveryStaffInput = {
  fullName: string;
  phone: string;
  status?: DeliveryStaffStatus;
};

export type DeliveryStaffUpdateInput = Partial<DeliveryStaffInput>;

export type DeliveryStaffRecord = {
  id: string;
  fullName: string;
  phone: string;
  status: DeliveryStaffStatus;
  _count?: {
    deliveries: number;
  };
};
