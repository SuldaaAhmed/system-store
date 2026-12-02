import type { BaseEntity } from "@/types/common.types";
import type { ListParams } from "@/types/api.types";

export type NotificationType =
  | "info"
  | "success"
  | "warning"
  | "error"
  | "low_stock"
  | "out_of_stock"
  | "delivery"
  | "reservation"
  | "verification";

export interface Notification extends BaseEntity {
  title: string;
  message: string;
  type: NotificationType;
  isRead: boolean;
  link?: string | null;
  readAt?: string | null;
}

export interface UnreadCount {
  count: number;
}

export type NotificationListParams = ListParams;

export interface NotificationPreferences {
  emailNotifications: boolean;
  pushNotifications: boolean;
  lowStockAlerts: boolean;
  outOfStockAlerts: boolean;
  deliveryUpdates: boolean;
  reservationUpdates: boolean;
  verificationUpdates: boolean;
  dailySummary: boolean;
}