import { adjustmentService } from "./adjustment.service";
import type { AdjustmentListQuery } from "./adjustment.types";

export const adjustmentController = {
  list: (query: AdjustmentListQuery = {}) => adjustmentService.list(query),
  get: (id: string) => adjustmentService.get(id),
  create: (input: unknown, actorId?: string) => ( adjustmentService as any).create(input, actorId),
  update: (id: string, input: unknown) => ( adjustmentService as any).update(id, input),
  remove: (id: string) => ( adjustmentService as any).remove(id),
};