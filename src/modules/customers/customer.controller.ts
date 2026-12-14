
import { customerService } from "./customer.service";
import type { CustomerListQuery } from "./customer.types";

export const customerController = {
  list: (query: CustomerListQuery = {}) =>
    customerService.list(query),

  get: (id: string) =>
    customerService.get(id),

  create: (input: unknown, actorId?: string) =>
    customerService.create(input, actorId),

  update: (id: string, input: unknown) =>
    customerService.update(id, input),

  remove: (id: string) =>
    customerService.remove(id),
};
