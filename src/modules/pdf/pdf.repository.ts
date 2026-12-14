import { createRecord, deactivateRecord, getRecord, listRecords, updateRecord } from "@/modules/module-kit";
import { pdfInclude } from "./pdf.mapper";
import type { PdfListQuery } from "./pdf.types";

const MODEL = "pdf";
export const pdfRepository = {
  list: (query: PdfListQuery) => listRecords(MODEL, query, { include: pdfInclude, searchFields: [] }),
  get: (id: string) => getRecord(MODEL, id, pdfInclude),
  create: (data: Record<string, unknown>) => createRecord(MODEL, data, pdfInclude),
  update: (id: string, data: Record<string, unknown>) => updateRecord(MODEL, id, data, pdfInclude),
  deactivate: (id: string) => deactivateRecord(MODEL, id),
};
