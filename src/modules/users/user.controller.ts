
import { userService } from "./user.service";
import type { UserListQuery } from "./user.types";

export const userController = {
  list: (query: UserListQuery = {}) =>
    userService.list(query),

  get: (id: string) =>
    userService.get(id),

  create: (input: unknown, actorId?: string) =>
    userService.create(input, actorId),

  update: (id: string, input: unknown) =>
    userService.update(id, input),

  remove: (id: string) =>
    userService.remove(id),
};
