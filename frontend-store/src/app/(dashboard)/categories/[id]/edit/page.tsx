import type { Metadata } from "next";
import { ModulePageContainer } from "@/components/shared/module-page-container";
import { Card, CardContent } from "@/components/ui/card";
import { CategoryForm } from "@/features/categories/components/category-form";

export const metadata: Metadata = {
  title: "Edit CategoriesSingular",
};

export default async function EditCategoryPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <ModulePageContainer title="Edit CategoriesSingular" description="Update this CategoriesLower record.">
      <Card>
        <CardContent className="pt-6">
          <CategoryForm id={id} />
        </CardContent>
      </Card>
    </ModulePageContainer>
  );
}
