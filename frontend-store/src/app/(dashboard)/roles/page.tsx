import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ModulePageContainer } from "@/components/shared/module-page-container";
import { RoleTable } from "@/features/roles/components/role-table";

export const metadata: Metadata = {
  title: "Roles",
};

export default function RoleListPage() {
  return (
    <ModulePageContainer
      title="Roles"
      description="Manage roles and their permissions."
      actions={
        <Button asChild>
          <Link href="/roles/new">
            <Plus className="size-4" />
            Add RolesSingular
          </Link>
        </Button>
      }
    >
      <RoleTable />
    </ModulePageContainer>
  );
}
