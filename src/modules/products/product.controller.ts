import { productService } from "./product.service";
import { validateListQuery } from "./product.validation";

export const productController = {
  async list(query: Record<string, unknown> = {}) {
    const validatedQuery = validateListQuery(query);

    return productService.list(validatedQuery);
  },

  async get(id: string) {
    return productService.get(id);
  },

  async create(input: unknown) {
    return productService.create(input);
  },

  async update(id: string, input: unknown) {
    return productService.update(id, input);
  },

  async deactivate(id: string) {
    return productService.deactivate(id);
  },

  async remove(id: string) {
    return productService.remove(id);
  },
};