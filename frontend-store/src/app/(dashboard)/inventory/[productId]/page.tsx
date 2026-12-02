import type { Metadata } from "next";
import { InventoryDetails } from "@/features/inventory/components/inventory-details";
import { InventoryHistory } from "@/features/inventory/components/inventory-history";
import { PageSection } from "@/components/layout/page-header";

export const metadata: Metadata = { title: "Inventory Details" };

export default async function InventoryDetailPage({
  params,
}: {
  params: Promise<{ productId: string }>;
}) {
  const { productId } = await params;
  return (
    <div className="space-y-8">
      <InventoryDetails productId={productId} />
      <PageSection title="Movement history" description="Every stock movement for this product.">
        <InventoryHistory productId={productId} />
      </PageSection>
    </div>
  );
}

