import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ModulePageContainer } from "@/components/shared/module-page-container";
import { ProductTable } from "@/features/products/components/product-table";

export const metadata: Metadata = {
  title: "Products",
};

export default function ProductListPage() {
  return (
    <ModulePageContainer
      title="Products"
      description="Manage your product catalog and pricing."
      actions={
        <Button asChild>
          <Link href="/products/new">
            <Plus className="size-4" />
            Add ProductsSingular
          </Link>
        </Button>
      }
    >
      <ProductTable />
    </ModulePageContainer>
  );
}
