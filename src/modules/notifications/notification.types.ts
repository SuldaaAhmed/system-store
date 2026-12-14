import type { PageQuery, PageResult } from "@/modules/module-kit";

export type NotificationId = string;
export type NotificationListQuery = PageQuery;
export type NotificationPage<T = unknown> = PageResult<T>;
export type NotificationInput = Record<string, unknown>;
export type NotificationRecord = Record<string, unknown> & { id: string };
