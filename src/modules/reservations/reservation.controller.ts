
import { reservationService } from "./reservation.service";
import type { ReservationListQuery } from "./reservation.types";

export const reservationController = {
  list: (query: ReservationListQuery = {}) =>
    reservationService.list(query),

  get: (id: string) =>
    reservationService.get(id),

  create: (input: unknown, actorId: string) =>
    reservationService.create(input, actorId),

  update: (id: string, input: unknown) =>
    reservationService.update(id, input),

  cancel: (id: string) =>
    reservationService.cancel(id),

  complete: (id: string, actorId: string) =>
    reservationService.complete(id, actorId),

  remove: (id: string) =>
    reservationService.cancel(id),
};
