import type { PageQuery, PageResult } from "@/modules/module-kit";
import type { RecordStatus } from "@prisma/client";

export type CategoryId = string;

export type CategoryListQuery = PageQuery;

export interface CreateCategoryInput {
  name: string;
  status?: RecordStatus;
}

export interface UpdateCategoryInput {
  name?: string;
  status?: RecordStatus;
}

export interface CategoryRecord {
  id: string;
  name: string;
  status: RecordStatus;
  createdAt: Date;
  updatedAt: Date;
  _count?: {
    products: number;
  };
}

export type CategoryPage = PageResult<CategoryRecord>;