import { createRecord, deactivateRecord, getRecord, listRecords, updateRecord } from "@/modules/module-kit";
import { adjustmentInclude } from "./adjustment.mapper";
import type { AdjustmentListQuery } from "./adjustment.types";

const MODEL = "adjustment";
export const adjustmentRepository = {
  list: (query: AdjustmentListQuery) => listRecords(MODEL, query, { include: adjustmentInclude, searchFields: ['referenceNumber', 'reason'] }),
  get: (id: string) => getRecord(MODEL, id, adjustmentInclude),
  create: (data: Record<string, unknown>) => createRecord(MODEL, data, adjustmentInclude),
  update: (id: string, data: Record<string, unknown>) => updateRecord(MODEL, id, data, adjustmentInclude),
  deactivate: (id: string) => deactivateRecord(MODEL, id),
};