import type { PageQuery, PageResult } from "@/modules/module-kit";
export type DeliveryId = string;
export type DeliveryListQuery = PageQuery;
export type DeliveryPage<T = unknown> = PageResult<T>;
export type DeliveryInput = Record<string, unknown>;
export type DeliveryRecord = Record<string, unknown> & { id: string };