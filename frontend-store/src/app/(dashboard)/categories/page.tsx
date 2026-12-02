import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ModulePageContainer } from "@/components/shared/module-page-container";
import { CategoryTable } from "@/features/categories/components/category-table";

export const metadata: Metadata = {
  title: "Categories",
};

export default function CategoryListPage() {
  return (
    <ModulePageContainer
      title="Categories"
      description="Organize products into categories."
      actions={
        <Button asChild>
          <Link href="/categories/new">
            <Plus className="size-4" />
            Add CategoriesSingular
          </Link>
        </Button>
      }
    >
      <CategoryTable />
    </ModulePageContainer>
  );
}
