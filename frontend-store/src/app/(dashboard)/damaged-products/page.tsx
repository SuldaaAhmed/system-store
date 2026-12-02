import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ModulePageContainer } from "@/components/shared/module-page-container";
import { DamagedProductTable } from "@/features/damaged-products/components/damaged-product-table";

export const metadata: Metadata = {
  title: "Damaged Products",
};

export default function DamagedProductListPage() {
  return (
    <ModulePageContainer
      title="Damaged Products"
      description="Track damaged and written-off products."
      actions={
        <Button asChild>
          <Link href="/damaged-products/new">
            <Plus className="size-4" />
            New Damaged ProductsSingular
          </Link>
        </Button>
      }
    >
      <DamagedProductTable />
    </ModulePageContainer>
  );
}
