import type { PageQuery, PageResult } from "@/modules/module-kit";

export type VerificationId = string;
export type VerificationListQuery = PageQuery;
export type VerificationPage<T = unknown> = PageResult<T>;
export type VerificationInput = Record<string, unknown>;
export type VerificationRecord = Record<string, unknown> & { id: string };
