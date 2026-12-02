import type { Metadata } from "next";
import { ModulePageContainer } from "@/components/shared/module-page-container";
import { Card, CardContent } from "@/components/ui/card";
import { CustomerForm } from "@/features/customers/components/customer-form";

export const metadata: Metadata = {
  title: "Edit CustomersSingular",
};

export default async function EditCustomerPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <ModulePageContainer title="Edit CustomersSingular" description="Update this CustomersLower record.">
      <Card>
        <CardContent className="pt-6">
          <CustomerForm id={id} />
        </CardContent>
      </Card>
    </ModulePageContainer>
  );
}
