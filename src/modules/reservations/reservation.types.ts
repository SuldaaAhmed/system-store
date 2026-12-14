
import type {
  PageQuery,
  PageResult,
} from "@/modules/module-kit";

export type ReservationId = string;

export type ReservationStatus =
  | "ACTIVE"
  | "COMPLETED"
  | "CANCELLED";

export type ReservationItemInput = {
  productId: string;
  quantity: number;
};

export type ReservationCreateInput = {
  customerId: string;
  reservedAt?: Date;
  expiresAt?: Date | null;
  note?: string | null;
  items: ReservationItemInput[];
};

export type ReservationUpdateInput = {
  customerId?: string;
  expiresAt?: Date | null;
  note?: string | null;
  items?: ReservationItemInput[];
};

export type ReservationListQuery = PageQuery;

export type ReservationPage<T = unknown> =
  PageResult<T>;
