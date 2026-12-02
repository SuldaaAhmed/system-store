import type { Metadata } from "next";
import { ModulePageContainer } from "@/components/shared/module-page-container";
import { Card, CardContent } from "@/components/ui/card";
import { DamagedProductForm } from "@/features/damaged-products/components/damaged-product-form";

export const metadata: Metadata = {
  title: "New Damaged ProductsSingular",
};

export default function NewDamagedProductPage() {
  return (
    <ModulePageContainer title="New Damaged ProductsSingular" description="Create a new Damaged ProductsLower record.">
      <Card>
        <CardContent className="pt-6">
          <DamagedProductForm />
        </CardContent>
      </Card>
    </ModulePageContainer>
  );
}
