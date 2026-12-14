import { permissionService } from "./permission.service";
import type { PermissionListQuery } from "./permission.types";

export const permissionController = {
  list: (query: PermissionListQuery = {}) => permissionService.list(query),
  get: (id: string) => permissionService.get(id),
  create: (input: unknown, actorId?: string) => ( permissionService as any).create(input, actorId),
  update: (id: string, input: unknown) => ( permissionService as any).update(id, input),
  remove: (id: string) => ( permissionService as any).remove(id),
};
