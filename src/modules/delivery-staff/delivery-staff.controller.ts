
import { deliverystaffService } from "./delivery-staff.service";

import type {
  DeliveryStaffListQuery,
} from "./delivery-staff.types";

export const deliverystaffController = {
  list: (query: DeliveryStaffListQuery = {}) =>
    deliverystaffService.list(query),

  get: (id: string) =>
    deliverystaffService.get(id),

  create: (input: unknown, actorId?: string) =>
    deliverystaffService.create(input, actorId),

  update: (id: string, input: unknown) =>
    deliverystaffService.update(id, input),

  remove: (id: string) =>
    deliverystaffService.remove(id),
};
