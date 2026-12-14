import type { PageQuery, PageResult } from "@/modules/module-kit";

export type ReportId = string;
export type ReportListQuery = PageQuery;
export type ReportPage<T = unknown> = PageResult<T>;
export type ReportInput = Record<string, unknown>;
export type ReportRecord = Record<string, unknown> & { id: string };
