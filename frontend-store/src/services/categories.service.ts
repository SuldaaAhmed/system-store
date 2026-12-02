import { deleteOne, getList, getOne, postOne, putOne } from "@/lib/api-client";
import { API_ENDPOINTS } from "@/lib/api-endpoints";
import type { ListParams } from "@/types/api.types";
import type {
  CreateCategoryInput,
  Category,
  UpdateCategoryInput,
} from "@/features/categories/types/category.types";

export const categoriesService = {
  list: (params?: ListParams) =>
    getList<Category>(API_ENDPOINTS.categories.list, params),

  get: (id: string) => getOne<Category>(API_ENDPOINTS.categories.detail(id)),

  create: (payload: CreateCategoryInput) =>
    postOne<Category, CreateCategoryInput>(API_ENDPOINTS.categories.list, payload),

  update: (id: string, payload: UpdateCategoryInput) =>
    putOne<Category, UpdateCategoryInput>(API_ENDPOINTS.categories.detail(id), payload),

  remove: (id: string) => deleteOne(API_ENDPOINTS.categories.detail(id)),

};
