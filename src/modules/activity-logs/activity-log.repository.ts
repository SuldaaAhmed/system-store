import { createRecord, deactivateRecord, getRecord, listRecords, updateRecord } from "@/modules/module-kit";
import { activitylogInclude } from "./activity-log.mapper";
import type { ActivityLogListQuery } from "./activity-log.types";

const MODEL = "activityLog";
export const activitylogRepository = {
  list: (query: ActivityLogListQuery) => listRecords(MODEL, query, { include: activitylogInclude, searchFields: ['module', 'description'] }),
  get: (id: string) => getRecord(MODEL, id, activitylogInclude),
  create: (data: Record<string, unknown>) => createRecord(MODEL, data, activitylogInclude),
  update: (id: string, data: Record<string, unknown>) => updateRecord(MODEL, id, data, activitylogInclude),
  deactivate: (id: string) => deactivateRecord(MODEL, id),
};