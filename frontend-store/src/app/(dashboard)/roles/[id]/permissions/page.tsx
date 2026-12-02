import type { Metadata } from "next";
import { ModulePageContainer } from "@/components/shared/module-page-container";
import { RolePermissionForm } from "@/features/roles/components/role-permission-form";

export const metadata: Metadata = {
  title: "Role Permissions",
};

export default async function RolePermissionsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <ModulePageContainer
      title="Role Permissions"
      description="Assign the permissions this role should grant."
    >
      <RolePermissionForm roleId={id} />
    </ModulePageContainer>
  );
}