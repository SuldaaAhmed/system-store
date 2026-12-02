import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ModulePageContainer } from "@/components/shared/module-page-container";
import { AdjustmentTable } from "@/features/adjustments/components/adjustment-table";

export const metadata: Metadata = {
  title: "Adjustments",
};

export default function AdjustmentListPage() {
  return (
    <ModulePageContainer
      title="Adjustments"
      description="Review and approve stock adjustments."
      actions={
        <Button asChild>
          <Link href="/adjustments/new">
            <Plus className="size-4" />
            New AdjustmentsSingular
          </Link>
        </Button>
      }
    >
      <AdjustmentTable />
    </ModulePageContainer>
  );
}
