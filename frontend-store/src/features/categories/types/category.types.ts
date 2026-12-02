import type { BaseEntity } from '@/types/common.types';
import type { ListParams } from '@/types/api.types';

export interface Category extends BaseEntity {
  id: string;
  name: string;
  description: string | null;
  isActive: boolean;
  referenceNumber?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateCategoryInput {
  name: string;
  description?: string | null;
  isActive?: boolean;
}

export type UpdateCategoryInput = Partial<CreateCategoryInput>;

export type CategoryListParams = ListParams;

export interface CategoryWithProducts extends Category {
  products: import('@/features/products/types/product.types').Product[];
}
