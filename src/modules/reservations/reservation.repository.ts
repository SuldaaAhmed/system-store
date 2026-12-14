
import {
  createRecord,
  getRecord,
  listRecords,
  updateRecord,
} from "@/modules/module-kit";

import { reservationInclude } from "./reservation.mapper";
import type { ReservationListQuery } from "./reservation.types";

const MODEL = "reservation";

export const reservationRepository = {
  list: (query: ReservationListQuery = {}) =>
    listRecords(
      MODEL,
      query,
      {
        include: reservationInclude,
        searchFields: ["referenceNumber"],
        orderBy: { createdAt: "desc" },
      }
    ),

  get: (id: string) =>
    getRecord(MODEL, id, reservationInclude),

  create: (data: Record<string, unknown>) =>
    createRecord(MODEL, data, reservationInclude),

  update: (
    id: string,
    data: Record<string, unknown>
  ) =>
    updateRecord(
      MODEL,
      id,
      data,
      reservationInclude
    ),
};
