import type { Metadata } from "next";
import { DamagedProductDetails } from "@/features/damaged-products/components/damaged-product-details";


export const metadata: Metadata = {
  title: "Damaged ProductsSingular details",
};

export default async function DamagedProductDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <div className="space-y-6">
      
      <DamagedProductDetails id={id} />
    </div>
  );
}
