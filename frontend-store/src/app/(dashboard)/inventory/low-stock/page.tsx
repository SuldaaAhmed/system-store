import type { Metadata } from "next";
import { ModulePageContainer } from "@/components/shared/module-page-container";
import { LowStockTable } from "@/features/inventory/components/low-stock-table";

export const metadata: Metadata = { title: "Low Stock" };

export default function LowStockPage() {
  return (
    <ModulePageContainer
      title="Low Stock"
      description="Products at or below their reorder level."
    >
      <LowStockTable />
    </ModulePageContainer>
  );
}

