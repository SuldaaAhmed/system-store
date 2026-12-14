import { createRecord, deactivateRecord, getRecord, listRecords, updateRecord } from "@/modules/module-kit";
import { damagedproductInclude } from "./damaged-product.mapper";
import type { DamagedProductListQuery } from "./damaged-product.types";

const MODEL = "damagedProduct";
export const damagedproductRepository = {
  list: (query: DamagedProductListQuery) => listRecords(MODEL, query, { include: damagedproductInclude, searchFields: ['referenceNumber', 'reason'] }),
  get: (id: string) => getRecord(MODEL, id, damagedproductInclude),
  create: (data: Record<string, unknown>) => createRecord(MODEL, data, damagedproductInclude),
  update: (id: string, data: Record<string, unknown>) => updateRecord(MODEL, id, data, damagedproductInclude),
  deactivate: (id: string) => deactivateRecord(MODEL, id),
};