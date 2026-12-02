import type { Metadata } from "next";
import { ModulePageContainer } from "@/components/shared/module-page-container";
import { Card, CardContent } from "@/components/ui/card";
import { ReservationForm } from "@/features/reservations/components/reservation-form";

export const metadata: Metadata = {
  title: "New ReservationsSingular",
};

export default function NewReservationPage() {
  return (
    <ModulePageContainer title="New ReservationsSingular" description="Create a new ReservationsLower record.">
      <Card>
        <CardContent className="pt-6">
          <ReservationForm />
        </CardContent>
      </Card>
    </ModulePageContainer>
  );
}
