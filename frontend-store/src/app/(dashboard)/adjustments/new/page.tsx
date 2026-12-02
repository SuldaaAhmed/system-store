import type { Metadata } from "next";
import { ModulePageContainer } from "@/components/shared/module-page-container";
import { Card, CardContent } from "@/components/ui/card";
import { AdjustmentForm } from "@/features/adjustments/components/adjustment-form";

export const metadata: Metadata = {
  title: "New AdjustmentsSingular",
};

export default function NewAdjustmentPage() {
  return (
    <ModulePageContainer title="New AdjustmentsSingular" description="Create a new AdjustmentsLower record.">
      <Card>
        <CardContent className="pt-6">
          <AdjustmentForm />
        </CardContent>
      </Card>
    </ModulePageContainer>
  );
}
