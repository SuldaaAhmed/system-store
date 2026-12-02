import type { BaseEntity } from '@/types/common.types';
import type { ListParams } from '@/types/api.types';

export interface Role extends BaseEntity {
  id: string;
  name: string;
  description: string | null;
  permissions: string[];
  userCount?: number;
  isSystem?: boolean;
  referenceNumber?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateRoleInput {
  name: string;
  description?: string | null;
}

export type UpdateRoleInput = Partial<CreateRoleInput>;

export type RoleListParams = ListParams;

export interface RolePermissionsPayload {
  permissionIds: string[];
}
