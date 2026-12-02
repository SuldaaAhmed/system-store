import type { BaseEntity } from "@/types/common.types";
import type { ListParams } from "@/types/api.types";

export interface Permission extends BaseEntity {
  name: string;
  key: string;
  module: string;
  description?: string | null;
}

export type PermissionListParams = ListParams;

export interface PermissionGroup {
  module: string;
  permissions: Permission[];
}