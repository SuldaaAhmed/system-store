import { pdfRepository } from "./pdf.repository";
import { validateCreate, validateUpdate } from "./pdf.validation";
import { prisma } from "@/lib/prisma";

export const pdfService = {
  list: (query: any = {}) => pdfRepository.list(query),
  get: (id: string) => pdfRepository.get(id),

  create: async (_input: unknown) => { throw new Error("This module is read-only. Use its dedicated command/service."); },
  update: async (_id: string, _input: unknown) => { throw new Error("This module is read-only."); },
  remove: async (_id: string) => { throw new Error("This record is immutable."); },
};
