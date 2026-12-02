import { deleteOne, getList, getOne, postOne, putOne } from "@/lib/api-client";
import { API_ENDPOINTS } from "@/lib/api-endpoints";
import type { ListParams } from "@/types/api.types";
import type {
  CreateUserInput,
  User,
  UpdateUserInput,
} from "@/features/users/types/user.types";

export const usersService = {
  list: (params?: ListParams) =>
    getList<User>(API_ENDPOINTS.users.list, params),

  get: (id: string) => getOne<User>(API_ENDPOINTS.users.detail(id)),

  create: (payload: CreateUserInput) =>
    postOne<User, CreateUserInput>(API_ENDPOINTS.users.list, payload),

  update: (id: string, payload: UpdateUserInput) =>
    putOne<User, UpdateUserInput>(API_ENDPOINTS.users.detail(id), payload),

  remove: (id: string) => deleteOne(API_ENDPOINTS.users.detail(id)),

};
