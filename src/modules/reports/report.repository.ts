import { createRecord, deactivateRecord, getRecord, listRecords, updateRecord } from "@/modules/module-kit";
import { reportInclude } from "./report.mapper";
import type { ReportListQuery } from "./report.types";

const MODEL = "report";
export const reportRepository = {
  list: (query: ReportListQuery) => listRecords(MODEL, query, { include: reportInclude, searchFields: [] }),
  get: (id: string) => getRecord(MODEL, id, reportInclude),
  create: (data: Record<string, unknown>) => createRecord(MODEL, data, reportInclude),
  update: (id: string, data: Record<string, unknown>) => updateRecord(MODEL, id, data, reportInclude),
  deactivate: (id: string) => deactivateRecord(MODEL, id),
};
