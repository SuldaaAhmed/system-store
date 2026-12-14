
import {
  createRecord,
  deactivateRecord,
  delegate,
  getRecord,
  listRecords,
  updateRecord,
} from "@/modules/module-kit";

import { categoryInclude } from "./category.mapper";

import type {
  CategoryListQuery,
  CreateCategoryInput,
  UpdateCategoryInput,
} from "./category.types";

const MODEL = "category";

export const categoryRepository = {
  list(query: CategoryListQuery) {
    return listRecords(MODEL, query, {
      include: categoryInclude,
      searchFields: ["name"],
      orderBy: { createdAt: "desc" },
    });
  },

  getById(id: string) {
    return getRecord(MODEL, id, categoryInclude);
  },

  findByName(name: string, excludeId?: string) {
    return delegate(MODEL).findFirst({
      where: {
        name: {
          equals: name,
          mode: "insensitive",
        },
        ...(excludeId ? { NOT: { id: excludeId } } : {}),
      },
    });
  },

  create(data: CreateCategoryInput) {
    return createRecord(
      MODEL,
      data as unknown as Record<string, unknown>,
      categoryInclude
    );
  },

  update(id: string, data: UpdateCategoryInput) {
    return updateRecord(
      MODEL,
      id,
      data as unknown as Record<string, unknown>,
      categoryInclude
    );
  },

  deactivate(id: string) {
    return deactivateRecord(MODEL, id);
  },
};
