import type { Metadata } from "next";
import { ModulePageContainer } from "@/components/shared/module-page-container";
import { Card, CardContent } from "@/components/ui/card";
import { UserForm } from "@/features/users/components/user-form";

export const metadata: Metadata = {
  title: "New UsersSingular",
};

export default function NewUserPage() {
  return (
    <ModulePageContainer
      title="New UsersSingular"
      description="Create a new UsersLower record."
    >
      <Card>
        <CardContent className="pt-6">
          <UserForm />
        </CardContent>
      </Card>
    </ModulePageContainer>
  );
}
