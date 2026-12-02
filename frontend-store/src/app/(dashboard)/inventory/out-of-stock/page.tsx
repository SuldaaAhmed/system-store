import type { Metadata } from "next";
import { ModulePageContainer } from "@/components/shared/module-page-container";
import { OutOfStockTable } from "@/features/inventory/components/out-of-stock-table";

export const metadata: Metadata = { title: "Out of Stock" };

export default function OutOfStockPage() {
  return (
    <ModulePageContainer
      title="Out of Stock"
      description="Products that are currently unavailable."
    >
      <OutOfStockTable />
    </ModulePageContainer>
  );
}

