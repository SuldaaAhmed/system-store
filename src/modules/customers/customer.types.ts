import type { PageQuery, PageResult } from "@/modules/module-kit";
export type CustomerId = string;
export type CustomerListQuery = PageQuery;
export type CustomerPage<T = unknown> = PageResult<T>;
export type CustomerInput = Record<string, unknown>;
export type CustomerRecord = Record<string, unknown> & { id: string };