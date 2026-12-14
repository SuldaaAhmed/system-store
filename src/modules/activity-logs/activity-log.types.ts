
import type { PageQuery, PageResult } from "@/modules/module-kit";
export type ActivityLogId = string;
export type ActivityLogListQuery = PageQuery;
export type ActivityLogPage<T = unknown> = PageResult<T>;
export type ActivityLogInput = Record<string, unknown>;
export type ActivityLogRecord = Record<string, unknown> & { id: string };