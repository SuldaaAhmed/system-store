import type { Metadata } from "next";
import { CategoryDetails } from "@/features/categories/components/category-details";

export const metadata: Metadata = {
  title: "CategoriesSingular details",
};

export default async function CategoryDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <CategoryDetails id={id} />;
}
