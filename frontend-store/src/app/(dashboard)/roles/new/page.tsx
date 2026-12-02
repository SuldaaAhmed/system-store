import type { Metadata } from "next";
import { ModulePageContainer } from "@/components/shared/module-page-container";
import { Card, CardContent } from "@/components/ui/card";
import { RoleForm } from "@/features/roles/components/role-form";

export const metadata: Metadata = {
  title: "New RolesSingular",
};

export default function NewRolePage() {
  return (
    <ModulePageContainer
      title="New RolesSingular"
      description="Create a new RolesLower record."
    >
      <Card>
        <CardContent className="pt-6">
          <RoleForm />
        </CardContent>
      </Card>
    </ModulePageContainer>
  );
}
