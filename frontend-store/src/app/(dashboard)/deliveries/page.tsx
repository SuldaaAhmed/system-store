import type { Metadata } from "next";
import { ModulePageContainer } from "@/components/shared/module-page-container";
import { DeliveryTable } from "@/features/deliveries/components/delivery-table";

export const metadata: Metadata = { title: "Deliveries" };

export default function DeliveriesPage() {
  return (
    <ModulePageContainer
      title="Deliveries"
      description="Track and manage customer deliveries."
    >
      <DeliveryTable />
    </ModulePageContainer>
  );
}

