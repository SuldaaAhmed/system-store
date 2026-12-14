import type { PageQuery, PageResult } from "@/modules/module-kit";

export type PermissionId = string;
export type PermissionListQuery = PageQuery;
export type PermissionPage<T = unknown> = PageResult<T>;
export type PermissionInput = Record<string, unknown>;
export type PermissionRecord = Record<string, unknown> & { id: string };
