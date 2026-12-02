import type { Metadata } from "next";
import { ModulePageContainer } from "@/components/shared/module-page-container";
import { Card, CardContent } from "@/components/ui/card";
import { ProductForm } from "@/features/products/components/product-form";

export const metadata: Metadata = {
  title: "Edit ProductsSingular",
};

export default async function EditProductPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <ModulePageContainer title="Edit ProductsSingular" description="Update this ProductsLower record.">
      <Card>
        <CardContent className="pt-6">
          <ProductForm id={id} />
        </CardContent>
      </Card>
    </ModulePageContainer>
  );
}
