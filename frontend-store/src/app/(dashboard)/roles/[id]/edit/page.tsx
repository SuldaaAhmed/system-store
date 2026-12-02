import type { Metadata } from "next";
import { ModulePageContainer } from "@/components/shared/module-page-container";
import { Card, CardContent } from "@/components/ui/card";
import { RoleForm } from "@/features/roles/components/role-form";

export const metadata: Metadata = {
  title: "Edit RolesSingular",
};

export default async function EditRolePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <ModulePageContainer title="Edit RolesSingular" description="Update this RolesLower record.">
      <Card>
        <CardContent className="pt-6">
          <RoleForm id={id} />
        </CardContent>
      </Card>
    </ModulePageContainer>
  );
}
