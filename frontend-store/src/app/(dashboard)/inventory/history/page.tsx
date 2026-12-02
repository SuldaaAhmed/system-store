import type { Metadata } from "next";
import { ModulePageContainer } from "@/components/shared/module-page-container";
import { InventoryHistory } from "@/features/inventory/components/inventory-history";

export const metadata: Metadata = { title: "Inventory History" };

export default function InventoryHistoryPage() {
  return (
    <ModulePageContainer
      title="Inventory History"
      description="A complete audit trail of stock movements."
    >
      <InventoryHistory />
    </ModulePageContainer>
  );
}

