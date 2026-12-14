import { createRecord, deactivateRecord, getRecord, listRecords, updateRecord } from "@/modules/module-kit";
import { verificationInclude } from "./verification.mapper";
import type { VerificationListQuery } from "./verification.types";

const MODEL = "stockVerification";
export const verificationRepository = {
  list: (query: VerificationListQuery) => listRecords(MODEL, query, { include: verificationInclude, searchFields: ['referenceNumber'] }),
  get: (id: string) => getRecord(MODEL, id, verificationInclude),
  create: (data: Record<string, unknown>) => createRecord(MODEL, data, verificationInclude),
  update: (id: string, data: Record<string, unknown>) => updateRecord(MODEL, id, data, verificationInclude),
  deactivate: (id: string) => deactivateRecord(MODEL, id),
};
