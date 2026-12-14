
import { roleService } from "./role.service";

import type {
  RoleListQuery,
} from "./role.types";

export const roleController = {
  list: (query: RoleListQuery = {}) =>
    roleService.list(query),

  get: (id: string) =>
    roleService.get(id),

  create: (input: unknown, actorId?: string) =>
    roleService.create(input, actorId),

  update: (id: string, input: unknown) =>
    roleService.update(id, input),

  remove: (id: string) =>
    roleService.remove(id),

  assignPermissions: (
    roleId: string,
    permissionIds: unknown
  ) =>
    roleService.assignPermissions(roleId, permissionIds),
};
