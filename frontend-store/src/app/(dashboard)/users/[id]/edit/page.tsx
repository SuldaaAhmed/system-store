import type { Metadata } from "next";
import { ModulePageContainer } from "@/components/shared/module-page-container";
import { Card, CardContent } from "@/components/ui/card";
import { UserForm } from "@/features/users/components/user-form";

export const metadata: Metadata = {
  title: "Edit UsersSingular",
};

export default async function EditUserPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <ModulePageContainer title="Edit UsersSingular" description="Update this UsersLower record.">
      <Card>
        <CardContent className="pt-6">
          <UserForm id={id} />
        </CardContent>
      </Card>
    </ModulePageContainer>
  );
}
