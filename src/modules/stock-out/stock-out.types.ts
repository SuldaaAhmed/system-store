import type { PageQuery, PageResult } from "@/modules/module-kit";

export type StockOutId = string;
export type StockOutListQuery = PageQuery;
export type StockOutPage<T = unknown> = PageResult<T>;
export type StockOutInput = Record<string, unknown>;
export type StockOutRecord = Record<string, unknown> & { id: string };
