import { createRecord, deactivateRecord, getRecord, listRecords, updateRecord } from "@/modules/module-kit";
import { notificationInclude } from "./notification.mapper";
import type { NotificationListQuery } from "./notification.types";

const MODEL = "notification";
export const notificationRepository = {
  list: (query: NotificationListQuery) => listRecords(MODEL, query, { include: notificationInclude, searchFields: ['title', 'message'] }),
  get: (id: string) => getRecord(MODEL, id, notificationInclude),
  create: (data: Record<string, unknown>) => createRecord(MODEL, data, notificationInclude),
  update: (id: string, data: Record<string, unknown>) => updateRecord(MODEL, id, data, notificationInclude),
  deactivate: (id: string) => deactivateRecord(MODEL, id),
};
