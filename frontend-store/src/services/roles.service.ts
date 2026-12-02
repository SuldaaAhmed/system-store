import { deleteOne, getList, getOne, postOne, putOne } from "@/lib/api-client";
import { API_ENDPOINTS } from "@/lib/api-endpoints";
import type { ListParams } from "@/types/api.types";
import type {
  CreateRoleInput,
  Role,
  UpdateRoleInput,
} from "@/features/roles/types/role.types";

export const rolesService = {
  list: (params?: ListParams) =>
    getList<Role>(API_ENDPOINTS.roles.list, params),

  get: (id: string) => getOne<Role>(API_ENDPOINTS.roles.detail(id)),

  create: (payload: CreateRoleInput) =>
    postOne<Role, CreateRoleInput>(API_ENDPOINTS.roles.list, payload),

  update: (id: string, payload: UpdateRoleInput) =>
    putOne<Role, UpdateRoleInput>(API_ENDPOINTS.roles.detail(id), payload),

  remove: (id: string) => deleteOne(API_ENDPOINTS.roles.detail(id)),

};
