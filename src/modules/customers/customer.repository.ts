import { createRecord, deactivateRecord, getRecord, listRecords, updateRecord } from "@/modules/module-kit";
import { customerInclude } from "./customer.mapper";
import type { CustomerListQuery } from "./customer.types";

const MODEL = "customer";
export const customerRepository = {
  list: (query: CustomerListQuery) => listRecords(MODEL, query, { include: customerInclude, searchFields: ['fullName', 'phone', 'email'] }),
  get: (id: string) => getRecord(MODEL, id, customerInclude),
  create: (data: Record<string, unknown>) => createRecord(MODEL, data, customerInclude),
  update: (id: string, data: Record<string, unknown>) => updateRecord(MODEL, id, data, customerInclude),
  deactivate: (id: string) => deactivateRecord(MODEL, id),
};