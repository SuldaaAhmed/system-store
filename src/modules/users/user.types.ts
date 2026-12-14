
import type { PageQuery, PageResult } from "@/modules/module-kit";

export type UserId = string;

export type UserStatus = "ACTIVE" | "INACTIVE";

export type UserListQuery = PageQuery;

export type UserPage<T = unknown> = PageResult<T>;

export type UserInput = {
  name?: string | null;
  username?: string | null;
  email?: string | null;
  password: string;
  roleId?: string | null;
  status?: UserStatus;
};

export type UserUpdateInput = {
  name?: string | null;
  username?: string | null;
  email?: string | null;
  roleId?: string | null;
  status?: UserStatus;
};

export type UserRecord = {
  id: string;
  name: string | null;
  username: string | null;
  email: string | null;
  roleId: string | null;
  status: UserStatus;
  createdAt?: Date;
  updatedAt?: Date;
};
