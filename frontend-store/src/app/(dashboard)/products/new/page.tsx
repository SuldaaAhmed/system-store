import type { Metadata } from "next";
import { ModulePageContainer } from "@/components/shared/module-page-container";
import { Card, CardContent } from "@/components/ui/card";
import { ProductForm } from "@/features/products/components/product-form";

export const metadata: Metadata = {
  title: "New ProductsSingular",
};

export default function NewProductPage() {
  return (
    <ModulePageContainer
      title="New ProductsSingular"
      description="Create a new ProductsLower record."
    >
      <Card>
        <CardContent className="pt-6">
          <ProductForm />
        </CardContent>
      </Card>
    </ModulePageContainer>
  );
}
