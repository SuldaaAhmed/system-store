import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ModulePageContainer } from "@/components/shared/module-page-container";
import { StockOutTable } from "@/features/stock-out/components/stock-out-table";

export const metadata: Metadata = { title: "Stock Out" };

export default function StockOutPage() {
  return (
    <ModulePageContainer
      title="Stock Out"
      description="Record customer sales, samples and outgoing transfers."
      actions={
        <Button asChild>
          <Link href="/stock-out/new">
            <Plus className="size-4" />
            New stock out
          </Link>
        </Button>
      }
    >
      <StockOutTable />
    </ModulePageContainer>
  );
}

