import type { Metadata } from "next";
import { ModulePageContainer } from "@/components/shared/module-page-container";
import { PermissionList } from "@/features/permissions/components/permission-list";

export const metadata: Metadata = { title: "Permissions" };

export default function PermissionsPage() {
  return (
    <ModulePageContainer
      title="Permissions"
      description="Browse every permission available in the system."
    >
      <PermissionList />
    </ModulePageContainer>
  );
}

