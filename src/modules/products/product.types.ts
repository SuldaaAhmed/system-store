import type { RecordStatus } from "@prisma/client";

export type ProductId = string;

export type ProductListQuery = {
  page?: number;
  limit?: number;
  search?: string;
  categoryId?: string;
  status?: RecordStatus;
};

export type CreateProductInput = {
  name: string;
  categoryId: string;
  unit?: string;
  minimumStock?: number;
};

export type UpdateProductInput = {
  name?: string;
  categoryId?: string;
  unit?: string;
  minimumStock?: number;
  status?: RecordStatus;
};

export type ProductInput =
  | CreateProductInput
  | UpdateProductInput;

export type ProductRecord = {
  id: string;
  name: string;
  categoryId: string | null;
  unit: string;
  minimumStock: number;
  status: RecordStatus;
  createdAt: Date;
  updatedAt: Date;

  category: {
    id: string;
    name: string;
  } | null;

  inventory: {
    currentQuantity: number;
  } | null;
};

export type ProductPage<T = ProductRecord> = {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
};