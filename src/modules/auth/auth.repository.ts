import { createRecord, deactivateRecord, getRecord, listRecords, updateRecord } from "@/modules/module-kit";
import { authInclude } from "./auth.mapper";
import type { AuthListQuery } from "./auth.types";

const MODEL = "user";
export const authRepository = {
  list: (query: AuthListQuery) => listRecords(MODEL, query, { include: authInclude, searchFields: ['username', 'email', 'name'] }),
  get: (id: string) => getRecord(MODEL, id, authInclude),
  create: (data: Record<string, unknown>) => createRecord(MODEL, data, authInclude),
  update: (id: string, data: Record<string, unknown>) => updateRecord(MODEL, id, data, authInclude),
  deactivate: (id: string) => deactivateRecord(MODEL, id),
};