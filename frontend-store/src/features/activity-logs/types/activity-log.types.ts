import type { BaseEntity } from "@/types/common.types";
import type { ListParams } from "@/types/api.types";

export interface ActivityLog extends BaseEntity {
  action: string;
  module: string;
  description: string;
  userId?: string | null;
  userName?: string | null;
  userEmail?: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
  metadata?: Record<string, unknown> | null;
}

export type ActivityLogListParams = ListParams;

export interface ActivityLogFilters extends ListParams {
  module?: string;
  userId?: string;
  action?: string;
}