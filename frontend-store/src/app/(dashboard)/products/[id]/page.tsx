import type { Metadata } from "next";
import { ProductDetails } from "@/features/products/components/product-details";

export const metadata: Metadata = {
  title: "ProductsSingular details",
};

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ProductDetails id={id} />;
}
