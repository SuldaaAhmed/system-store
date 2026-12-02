import type { Metadata } from "next";
import { ModulePageContainer } from "@/components/shared/module-page-container";
import { Card, CardContent } from "@/components/ui/card";
import { CustomerForm } from "@/features/customers/components/customer-form";

export const metadata: Metadata = {
  title: "New CustomersSingular",
};

export default function NewCustomerPage() {
  return (
    <ModulePageContainer
      title="New CustomersSingular"
      description="Create a new CustomersLower record."
    >
      <Card>
        <CardContent className="pt-6">
          <CustomerForm />
        </CardContent>
      </Card>
    </ModulePageContainer>
  );
}
