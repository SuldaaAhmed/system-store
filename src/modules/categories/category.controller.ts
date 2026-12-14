import { categoryService } from "./category.service";
import type { CategoryListQuery } from "./category.types";

export const categoryController = {
  list(query: CategoryListQuery = {}) {
    return categoryService.list(query);
  },

  get(id: string) {
    return categoryService.get(id);
  },

  create(input: unknown) {
    return categoryService.create(input);
  },

  update(id: string, input: unknown) {
    return categoryService.update(id, input);
  },

  deactivate(id: string) {
    return categoryService.deactivate(id);
  },
};