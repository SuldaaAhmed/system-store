import type { PageQuery, PageResult } from "@/modules/module-kit";

export type StockInId = string;
export type StockInListQuery = PageQuery;
export type StockInPage<T = unknown> = PageResult<T>;
export type StockInInput = Record<string, unknown>;
export type StockInRecord = Record<string, unknown> & { id: string };
