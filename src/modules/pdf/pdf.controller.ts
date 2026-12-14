import { pdfService } from "./pdf.service";
import type { PdfListQuery } from "./pdf.types";

export const pdfController = {
  list: (query: PdfListQuery = {}) => pdfService.list(query),
  get: (id: string) => pdfService.get(id),
  create: (input: unknown, actorId?: string) => ( pdfService as any).create(input, actorId),
  update: (id: string, input: unknown) => ( pdfService as any).update(id, input),
  remove: (id: string) => ( pdfService as any).remove(id),
};
