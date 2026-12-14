import type { ProductRecord } from "./product.types";

export function mapProduct(product: ProductRecord) {
  return {
    id: product.id,
    name: product.name,
    categoryId: product.categoryId,
    category: product.category ?? null,
    unit: product.unit,
    minimumStock: product.minimumStock,
    status: product.status,
    currentQuantity:
      product.inventory?.currentQuantity ?? 0,
    createdAt: product.createdAt,
    updatedAt: product.updatedAt,
  };
}

export function mapProductList(products: ProductRecord[]) {
  return products.map(mapProduct);
}