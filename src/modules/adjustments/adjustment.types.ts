
import type { PageQuery, PageResult } from "@/modules/module-kit";
export type AdjustmentId = string;
export type AdjustmentListQuery = PageQuery;
export type AdjustmentPage<T = unknown> = PageResult<T>;
export type AdjustmentInput = Record<string, unknown>;
export type AdjustmentRecord = Record<string, unknown> & { id: string };
