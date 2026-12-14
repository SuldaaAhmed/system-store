
import type { PageQuery, PageResult } from "@/modules/module-kit";

export type RoleId = string;

export type RoleStatus = "ACTIVE" | "INACTIVE";

export type RoleListQuery = PageQuery;

export type RolePage<T = unknown> = PageResult<T>;

export type RoleInput = {
  name: string;
  description?: string | null;
  status?: RoleStatus;
};

export type RoleUpdateInput = {
  name?: string;
  description?: string | null;
  status?: RoleStatus;
};

export type RoleRecord = {
  id: string;
  name: string;
  description: string | null;
  status: RoleStatus;
  isSystem: boolean;
};

export type AssignRolePermissionsInput = {
  permissionIds: string[];
};
