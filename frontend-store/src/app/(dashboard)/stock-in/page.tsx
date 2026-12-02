import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ModulePageContainer } from "@/components/shared/module-page-container";
import { StockInTable } from "@/features/stock-in/components/stock-in-table";

export const metadata: Metadata = { title: "Stock In" };

export default function StockInPage() {
  return (
    <ModulePageContainer
      title="Stock In"
      description="Record incoming stock, customer returns and transfers."
      actions={
        <Button asChild>
          <Link href="/stock-in/new">
            <Plus className="size-4" />
            New stock in
          </Link>
        </Button>
      }
    >
      <StockInTable />
    </ModulePageContainer>
  );
}

