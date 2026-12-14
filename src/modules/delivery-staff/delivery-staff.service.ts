
import { deliverystaffRepository } from "./delivery-staff.repository";

import {
  validateCreate,
  validateUpdate,
} from "./delivery-staff.validation";

import type {
  DeliveryStaffListQuery,
} from "./delivery-staff.types";

export const deliverystaffService = {
  list: (query: DeliveryStaffListQuery = {}) =>
    deliverystaffRepository.list(query),

  get: (id: string) =>
    deliverystaffRepository.get(id),

  create: (input: unknown, _actorId?: string) => {
    const data = validateCreate(input);

    return deliverystaffRepository.create(data);
  },

  update: (id: string, input: unknown) => {
    const data = validateUpdate(input);

    return deliverystaffRepository.update(id, data);
  },

  remove: (id: string) =>
    deliverystaffRepository.deactivate(id),
};
