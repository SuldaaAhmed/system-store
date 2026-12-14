
import {
  createRecord,
  deactivateRecord,
  getRecord,
  listRecords,
  updateRecord,
} from "@/modules/module-kit";

import { deliverystaffInclude } from "./delivery-staff.mapper";

import type {
  DeliveryStaffListQuery,
} from "./delivery-staff.types";

const MODEL = "deliveryStaff";

export const deliverystaffRepository = {
  list: (query: DeliveryStaffListQuery = {}) =>
    listRecords(MODEL, query, {
      include: deliverystaffInclude,
      searchFields: ["fullName", "phone"],
    }),

  get: (id: string) =>
    getRecord(MODEL, id, deliverystaffInclude),

  create: (data: Record<string, unknown>) =>
    createRecord(MODEL, data, deliverystaffInclude),

  update: (
    id: string,
    data: Record<string, unknown>
  ) =>
    updateRecord(MODEL, id, data, deliverystaffInclude),

  deactivate: (id: string) =>
    deactivateRecord(MODEL, id),
};
