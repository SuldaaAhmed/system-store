import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ModulePageContainer } from "@/components/shared/module-page-container";
import { UserTable } from "@/features/users/components/user-table";

export const metadata: Metadata = {
  title: "Users",
};

export default function UserListPage() {
  return (
    <ModulePageContainer
      title="Users"
      description="Manage system users and access."
      actions={
        <Button asChild>
          <Link href="/users/new">
            <Plus className="size-4" />
            Add UsersSingular
          </Link>
        </Button>
      }
    >
      <UserTable />
    </ModulePageContainer>
  );
}
