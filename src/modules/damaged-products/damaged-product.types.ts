import type { PageQuery, PageResult } from "@/modules/module-kit";
export type DamagedProductId = string;
export type DamagedProductListQuery = PageQuery;
export type DamagedProductPage<T = unknown> = PageResult<T>;
export type DamagedProductInput = Record<string, unknown>;
export type DamagedProductRecord = Record<string, unknown> & { id: string };