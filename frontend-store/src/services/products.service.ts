import { deleteOne, getList, getOne, postOne, putOne } from "@/lib/api-client";
import { API_ENDPOINTS } from "@/lib/api-endpoints";
import type { ListParams } from "@/types/api.types";
import type {
  CreateProductInput,
  Product,
  UpdateProductInput,
} from "@/features/products/types/product.types";

export const productsService = {
  list: (params?: ListParams) =>
    getList<Product>(API_ENDPOINTS.products.list, params),

  get: (id: string) => getOne<Product>(API_ENDPOINTS.products.detail(id)),

  create: (payload: CreateProductInput) =>
    postOne<Product, CreateProductInput>(API_ENDPOINTS.products.list, payload),

  update: (id: string, payload: UpdateProductInput) =>
    putOne<Product, UpdateProductInput>(API_ENDPOINTS.products.detail(id), payload),

  remove: (id: string) => deleteOne(API_ENDPOINTS.products.detail(id)),

  history: (id: string, params?: ListParams) =>
    getList<import("@/features/products/types/product.types").ProductHistoryEntry>(
      API_ENDPOINTS.products.history(id),
      params,
    ),

  stockSummary: (id: string) =>
    getOne<import("@/features/products/types/product.types").ProductStockSummary>(
      `${API_ENDPOINTS.products.detail(id)}/stock-summary`,
    ),
};
