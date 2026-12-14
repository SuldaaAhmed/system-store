import { createRecord, deactivateRecord, getRecord, listRecords, updateRecord } from "@/modules/module-kit";
import { permissionInclude } from "./permission.mapper";
import type { PermissionListQuery } from "./permission.types";

const MODEL = "permission";
export const permissionRepository = {
  list: (query: PermissionListQuery) => listRecords(MODEL, query, { include: permissionInclude, searchFields: ['key', 'module', 'action'] }),
  get: (id: string) => getRecord(MODEL, id, permissionInclude),
  create: (data: Record<string, unknown>) => createRecord(MODEL, data, permissionInclude),
  update: (id: string, data: Record<string, unknown>) => updateRecord(MODEL, id, data, permissionInclude),
  deactivate: (id: string) => deactivateRecord(MODEL, id),
};
