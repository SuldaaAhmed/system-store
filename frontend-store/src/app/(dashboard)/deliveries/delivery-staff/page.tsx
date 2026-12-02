import type { Metadata } from "next";
import { ModulePageContainer } from "@/components/shared/module-page-container";
import { DeliveryStaffTable } from "@/features/deliveries/components/delivery-staff-table";

export const metadata: Metadata = { title: "Delivery Staff" };

export default function DeliveryStaffPage() {
  return (
    <ModulePageContainer
      title="Delivery Staff"
      description="Manage the people who deliver orders to customers."
    >
      <DeliveryStaffTable />
    </ModulePageContainer>
  );
}

