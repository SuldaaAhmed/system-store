import { prisma } from "@/lib/prisma";
import { categoryRepository } from "./category.repository";
import { mapCategory, mapCategoryList } from "./category.mapper";
import {
  validateCreate,
  validateUpdate,
} from "./category.validation";

import type {
  CategoryListQuery,
  CreateCategoryInput,
  UpdateCategoryInput,
} from "./category.types";

function isUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "P2002"
  );
}

export const categoryService = {
  async list(query: CategoryListQuery = {}) {
    const result = await categoryRepository.list(query);

    return {
      data: mapCategoryList(result.data as never[]),
      pagination: result.pagination,
    };
  },

  async get(id: string) {
    if (!id?.trim()) {
      throw new Error("Category ID is required.");
    }

    const category = await categoryRepository.getById(id);

    return mapCategory(category as never);
  },

  async create(input: unknown) {
    const data: CreateCategoryInput = validateCreate(input);

    const existing = await categoryRepository.findByName(data.name);

    if (existing) {
      throw new Error("A category with this name already exists.");
    }

    try {
      const category = await categoryRepository.create(data);
      return mapCategory(category as never);
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        throw new Error("A category with this name already exists.");
      }

      throw error;
    }
  },

  async update(id: string, input: unknown) {
    if (!id?.trim()) {
      throw new Error("Category ID is required.");
    }

    const data: UpdateCategoryInput = validateUpdate(input);

    await categoryRepository.getById(id);

    if (data.name) {
      const existing = await categoryRepository.findByName(data.name, id);

      if (existing) {
        throw new Error("A category with this name already exists.");
      }
    }

    try {
      const category = await categoryRepository.update(id, data);
      return mapCategory(category as never);
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        throw new Error("A category with this name already exists.");
      }

      throw error;
    }
  },

  async deactivate(id: string) {
    if (!id?.trim()) {
      throw new Error("Category ID is required.");
    }

    const category = await categoryRepository.getById(id);

    if (category.status === "INACTIVE") {
      throw new Error("Category is already inactive.");
    }

    const activeProducts = await prisma.product.count({
      where: {
        categoryId: id,
        status: "ACTIVE",
      },
    });

    if (activeProducts > 0) {
      throw new Error(
        "This category cannot be deactivated while it has active products."
      );
    }

    return categoryRepository.deactivate(id);
  },
};