import type { Metadata } from "next";
import { ModulePageContainer } from "@/components/shared/module-page-container";
import { ProductHistory } from "@/features/products/components/product-history";
import { ProductStockSummary } from "@/features/products/components/product-stock-summary";

export const metadata: Metadata = { title: "Product History" };

export default async function ProductHistoryPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <ModulePageContainer
      title="Product History"
      description="Stock movements and current availability for this product."
    >
      <ProductStockSummary productId={id} />
      <ProductHistory productId={id} />
    </ModulePageContainer>
  );
}

