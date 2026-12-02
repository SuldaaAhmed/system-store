import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ModulePageContainer } from "@/components/shared/module-page-container";
import { CustomerTable } from "@/features/customers/components/customer-table";

export const metadata: Metadata = {
  title: "Customers",
};

export default function CustomerListPage() {
  return (
    <ModulePageContainer
      title="Customers"
      description="Manage customer records and history."
      actions={
        <Button asChild>
          <Link href="/customers/new">
            <Plus className="size-4" />
            Add CustomersSingular
          </Link>
        </Button>
      }
    >
      <CustomerTable />
    </ModulePageContainer>
  );
}
