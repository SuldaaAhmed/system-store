import { deleteOne, getList, getOne, postOne, putOne } from "@/lib/api-client";
import { API_ENDPOINTS } from "@/lib/api-endpoints";
import type { ListParams } from "@/types/api.types";
import type {
  CreateDamagedProductInput,
  DamagedProduct,
  UpdateDamagedProductInput,
} from "@/features/damaged-products/types/damaged-product.types";

export const damagedProductsService = {
  list: (params?: ListParams) =>
    getList<DamagedProduct>(API_ENDPOINTS.damagedProducts.list, params),

  get: (id: string) => getOne<DamagedProduct>(API_ENDPOINTS.damagedProducts.detail(id)),

  create: (payload: CreateDamagedProductInput) =>
    postOne<DamagedProduct, CreateDamagedProductInput>(API_ENDPOINTS.damagedProducts.list, payload),

  update: (id: string, payload: UpdateDamagedProductInput) =>
    putOne<DamagedProduct, UpdateDamagedProductInput>(API_ENDPOINTS.damagedProducts.detail(id), payload),

  remove: (id: string) => deleteOne(API_ENDPOINTS.damagedProducts.detail(id)),

};
