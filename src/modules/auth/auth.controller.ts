import { authService } from "./auth.service";
import type { AuthListQuery } from "./auth.types";

export const authController = {
  list: (query: AuthListQuery = {}) => authService.list(query),
  get: (id: string) => authService.get(id),
  create: (input: unknown, actorId?: string) => ( authService as any).create(input, actorId),
  update: (id: string, input: unknown) => ( authService as any).update(id, input),
  remove: (id: string) => ( authService as any).remove(id),
};