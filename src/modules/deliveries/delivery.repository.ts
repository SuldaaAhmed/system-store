import { createRecord, deactivateRecord, getRecord, listRecords, updateRecord } from "@/modules/module-kit";
import { deliveryInclude } from "./delivery.mapper";
import type { DeliveryListQuery } from "./delivery.types";

const MODEL = "delivery";
export const deliveryRepository = {
  list: (query: DeliveryListQuery) => listRecords(MODEL, query, { include: deliveryInclude, searchFields: ['referenceNumber'] }),
  get: (id: string) => getRecord(MODEL, id, deliveryInclude),
  create: (data: Record<string, unknown>) => createRecord(MODEL, data, deliveryInclude),
  update: (id: string, data: Record<string, unknown>) => updateRecord(MODEL, id, data, deliveryInclude),
  deactivate: (id: string) => deactivateRecord(MODEL, id),
};