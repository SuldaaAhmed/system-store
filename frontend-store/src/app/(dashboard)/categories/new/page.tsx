import type { Metadata } from "next";
import { ModulePageContainer } from "@/components/shared/module-page-container";
import { Card, CardContent } from "@/components/ui/card";
import { CategoryForm } from "@/features/categories/components/category-form";

export const metadata: Metadata = {
  title: "New CategoriesSingular",
};

export default function NewCategoryPage() {
  return (
    <ModulePageContainer
      title="New CategoriesSingular"
      description="Create a new CategoriesLower record."
    >
      <Card>
        <CardContent className="pt-6">
          <CategoryForm />
        </CardContent>
      </Card>
    </ModulePageContainer>
  );
}
