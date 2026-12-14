import { createRecord, deactivateRecord, getRecord, listRecords, updateRecord } from "@/modules/module-kit";
import { stockinInclude } from "./stock-in.mapper";
import type { StockInListQuery } from "./stock-in.types";

const MODEL = "stockIn";
export const stockinRepository = {
  list: (query: StockInListQuery) => listRecords(MODEL, query, { include: stockinInclude, searchFields: ['referenceNumber'] }),
  get: (id: string) => getRecord(MODEL, id, stockinInclude),
  create: (data: Record<string, unknown>) => createRecord(MODEL, data, stockinInclude),
  update: (id: string, data: Record<string, unknown>) => updateRecord(MODEL, id, data, stockinInclude),
  deactivate: (id: string) => deactivateRecord(MODEL, id),
};
