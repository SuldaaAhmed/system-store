import type { Metadata } from "next";
import Link from "next/link";
import { History } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ModulePageContainer } from "@/components/shared/module-page-container";
import { InventoryTable } from "@/features/inventory/components/inventory-table";

export const metadata: Metadata = { title: "Inventory" };

export default function InventoryPage() {
  return (
    <ModulePageContainer
      title="Inventory"
      description="Real-time stock levels across every product."
      actions={
        <Button variant="outline" asChild>
          <Link href="/inventory/history">
            <History className="size-4" />
            Movement history
          </Link>
        </Button>
      }
    >
      <InventoryTable />
    </ModulePageContainer>
  );
}

