import type { PageQuery, PageResult } from "@/modules/module-kit";
export type AuthId = string;
export type AuthListQuery = PageQuery;
export type AuthPage<T = unknown> = PageResult<T>;
export type AuthInput = Record<string, unknown>;
export type AuthRecord = Record<string, unknown> & { id: string };