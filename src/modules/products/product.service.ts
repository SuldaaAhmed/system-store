import { productRepository } from "./product.repository";

import {
  validateCreate,
  validateUpdate,
  validateId,
} from "./product.validation";

import {
  mapProduct,
  mapProductList,
} from "./product.mapper";

import type { ProductListQuery } from "./product.types";

export const productService = {
  /**
   * Get products with pagination, search and filters.
   */
  async list(query: ProductListQuery = {}) {
    const result = await productRepository.list(query);

    return {
      data: mapProductList(result.data),
      pagination: result.pagination,
    };
  },

  /**
   * Get one product by ID.
   */
  async get(id: string) {
    const productId = validateId(id);

    const product = await productRepository.get(productId);

    return mapProduct(product);
  },

  /**
   * Create a new product.
   */
  async create(input: unknown) {
    const data = validateCreate(input);

    // Check that category exists and is active.
    const category =
      await productRepository.findActiveCategory(
        data.categoryId
      );

    if (!category) {
      throw new Error(
        "Category does not exist or is inactive."
      );
    }

    // Prevent duplicate product names.
    const existingProduct =
      await productRepository.findByName(data.name);

    if (existingProduct) {
      throw new Error(
        "A product with this name already exists."
      );
    }

    try {
      const product =
        await productRepository.create(data);

      return mapProduct(product);
    } catch (error) {
      if (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        error.code === "P2002"
      ) {
        throw new Error(
          "A product with this name already exists."
        );
      }

      throw error;
    }
  },

  /**
   * Update product information.
   */
  async update(id: string, input: unknown) {
    const productId = validateId(id);
    const data = validateUpdate(input);

    // Ensure product exists.
    await productRepository.get(productId);

    // Validate category if it is being changed.
    if (data.categoryId !== undefined) {
      const category =
        await productRepository.findActiveCategory(
          data.categoryId
        );

      if (!category) {
        throw new Error(
          "Category does not exist or is inactive."
        );
      }
    }

    // Check duplicate name.
    if (data.name !== undefined) {
      const existingProduct =
        await productRepository.findByName(
          data.name,
          productId
        );

      if (existingProduct) {
        throw new Error(
          "Another product already uses this name."
        );
      }
    }

    try {
      const product =
        await productRepository.update(
          productId,
          data
        );

      return mapProduct(product);
    } catch (error) {
      if (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        error.code === "P2002"
      ) {
        throw new Error(
          "A product with this name already exists."
        );
      }

      throw error;
    }
  },

  /**
   * Deactivate product without deleting its history.
   */
  async deactivate(id: string) {
    const productId = validateId(id);

    const existingProduct =
      await productRepository.get(productId);

    if (existingProduct.status === "INACTIVE") {
      throw new Error("Product is already inactive.");
    }

    const currentQuantity =
      existingProduct.inventory?.currentQuantity ?? 0;

    if (currentQuantity > 0) {
      throw new Error(
        "Product cannot be deactivated while stock remains."
      );
    }

    const product =
      await productRepository.deactivate(productId);

    return mapProduct(product);
  },

  /**
   * Alias for deactivate.
   */
  async remove(id: string) {
    return productService.deactivate(id);
  },
};