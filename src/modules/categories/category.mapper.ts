import type { CategoryRecord } from "./category.types";

export const categoryInclude = {
  _count: {
    select: {
      products: true,
    },
  },
} as const;

export function mapCategory(record: CategoryRecord | null) {
  if (!record) return null;

  return {
    id: record.id,
    name: record.name,
    status: record.status,
    productCount: record._count?.products ?? 0,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

export function mapCategoryList(records: CategoryRecord[]) {
  return records.map(mapCategory);
}