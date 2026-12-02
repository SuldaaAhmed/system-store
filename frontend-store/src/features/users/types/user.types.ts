import type { BaseEntity } from '@/types/common.types';
import type { ListParams } from '@/types/api.types';

export interface User extends BaseEntity {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  roleId: string;
  roleName?: string | null;
  status: string;
  referenceNumber?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateUserInput {
  name: string;
  email: string;
  phone?: string | null;
  roleId: string;
  status?: string;
  password?: string;
}

export type UpdateUserInput = Partial<CreateUserInput>;

export type UserListParams = ListParams;

export interface UserStatusPayload {
  status: string;
}
