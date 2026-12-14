import { damagedproductService } from "./damaged-product.service";
import type { DamagedProductListQuery } from "./damaged-product.types";

export const damagedproductController = {
  list: (query: DamagedProductListQuery = {}) => damagedproductService.list(query),
  get: (id: string) => damagedproductService.get(id),
  create: (input: unknown, actorId?: string) => ( damagedproductService as any).create(input, actorId),
  update: (id: string, input: unknown) => ( damagedproductService as any).update(id, input),
  remove: (id: string) => ( damagedproductService as any).remove(id),
};