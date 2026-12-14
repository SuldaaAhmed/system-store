import type { PageQuery, PageResult } from "@/modules/module-kit";

export type PdfId = string;
export type PdfListQuery = PageQuery;
export type PdfPage<T = unknown> = PageResult<T>;
export type PdfInput = Record<string, unknown>;
export type PdfRecord = Record<string, unknown> & { id: string };
