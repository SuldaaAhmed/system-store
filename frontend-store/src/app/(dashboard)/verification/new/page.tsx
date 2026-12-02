import type { Metadata } from "next";
import { ModulePageContainer } from "@/components/shared/module-page-container";
import { Card, CardContent } from "@/components/ui/card";
import { VerificationCreateForm } from "@/features/verification/components/verification-create-form";

export const metadata: Metadata = { title: "New Verification" };

export default function NewVerificationPage() {
  return (
    <ModulePageContainer
      title="New Verification"
      description="Count physical stock and compare it with system quantities."
    >
      <Card>
        <CardContent className="pt-6">
          <VerificationCreateForm />
        </CardContent>
      </Card>
    </ModulePageContainer>
  );
}

