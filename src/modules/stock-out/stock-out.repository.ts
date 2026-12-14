import { createRecord, deactivateRecord, getRecord, listRecords, updateRecord } from "@/modules/module-kit";
import { stockoutInclude } from "./stock-out.mapper";
import type { StockOutListQuery } from "./stock-out.types";

const MODEL = "stockOut";
export const stockoutRepository = {
  list: (query: StockOutListQuery) => listRecords(MODEL, query, { include: stockoutInclude, searchFields: ['referenceNumber'] }),
  get: (id: string) => getRecord(MODEL, id, stockoutInclude),
  create: (data: Record<string, unknown>) => createRecord(MODEL, data, stockoutInclude),
  update: (id: string, data: Record<string, unknown>) => updateRecord(MODEL, id, data, stockoutInclude),
  deactivate: (id: string) => deactivateRecord(MODEL, id),
};
