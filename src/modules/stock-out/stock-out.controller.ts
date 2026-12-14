import { stockoutService } from "./stock-out.service";
import type { StockOutListQuery } from "./stock-out.types";

export const stockoutController = {
  list: (query: StockOutListQuery = {}) => stockoutService.list(query),
  get: (id: string) => stockoutService.get(id),
  create: (input: unknown, actorId?: string) => ( stockoutService as any).create(input, actorId),
  update: (id: string, input: unknown) => ( stockoutService as any).update(id, input),
  remove: (id: string) => ( stockoutService as any).remove(id),
};
