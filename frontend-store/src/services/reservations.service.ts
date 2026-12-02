import { deleteOne, getList, getOne, postOne, putOne } from "@/lib/api-client";
import { API_ENDPOINTS } from "@/lib/api-endpoints";
import type { ListParams } from "@/types/api.types";
import type {
  CreateReservationInput,
  Reservation,
  UpdateReservationInput,
} from "@/features/reservations/types/reservation.types";

export const reservationsService = {
  list: (params?: ListParams) =>
    getList<Reservation>(API_ENDPOINTS.reservations.list, params),

  get: (id: string) => getOne<Reservation>(API_ENDPOINTS.reservations.detail(id)),

  create: (payload: CreateReservationInput) =>
    postOne<Reservation, CreateReservationInput>(API_ENDPOINTS.reservations.list, payload),

  update: (id: string, payload: UpdateReservationInput) =>
    putOne<Reservation, UpdateReservationInput>(API_ENDPOINTS.reservations.detail(id), payload),

  remove: (id: string) => deleteOne(API_ENDPOINTS.reservations.detail(id)),

  cancel: (id: string, reason?: string) =>
    postOne<Reservation, { reason?: string }>(API_ENDPOINTS.reservations.cancel(id), { reason }),

  complete: (id: string) => postOne<Reservation>(API_ENDPOINTS.reservations.complete(id)),
};
