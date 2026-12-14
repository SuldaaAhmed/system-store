import { reportRepository } from "./report.repository";
import { validateCreate, validateUpdate } from "./report.validation";
import { prisma } from "@/lib/prisma";

export const reportService = {
  list: (query: any = {}) => reportRepository.list(query),
  get: (id: string) => reportRepository.get(id),

  create: async (_input: unknown) => { throw new Error("This module is read-only. Use its dedicated command/service."); },
  update: async (_id: string, _input: unknown) => { throw new Error("This module is read-only."); },
  remove: async (_id: string) => { throw new Error("This record is immutable."); },
};
