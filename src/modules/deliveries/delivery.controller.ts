import { deliveryService } from "./delivery.service";
import type { DeliveryListQuery } from "./delivery.types";

export const deliveryController = {
  list: (query: DeliveryListQuery = {}) => deliveryService.list(query),
  get: (id: string) => deliveryService.get(id),
  create: (input: unknown, actorId?: string) => ( deliveryService as any).create(input, actorId),
  update: (id: string, input: unknown) => ( deliveryService as any).update(id, input),
  remove: (id: string) => ( deliveryService as any).remove(id),
};
