import { reportService } from "./report.service";
import type { ReportListQuery } from "./report.types";

export const reportController = {
  list: (query: ReportListQuery = {}) => reportService.list(query),
  get: (id: string) => reportService.get(id),
  create: (input: unknown, actorId?: string) => ( reportService as any).create(input, actorId),
  update: (id: string, input: unknown) => ( reportService as any).update(id, input),
  remove: (id: string) => ( reportService as any).remove(id),
};
