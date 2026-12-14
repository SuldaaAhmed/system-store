import { stockinService } from "./stock-in.service";
import type { StockInListQuery } from "./stock-in.types";

export const stockinController = {
  list: (query: StockInListQuery = {}) => stockinService.list(query),
  get: (id: string) => stockinService.get(id),
  create: (input: unknown, actorId?: string) => ( stockinService as any).create(input, actorId),
  update: (id: string, input: unknown) => ( stockinService as any).update(id, input),
  remove: (id: string) => ( stockinService as any).remove(id),
};
