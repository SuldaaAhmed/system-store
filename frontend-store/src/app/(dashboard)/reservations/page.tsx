import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ModulePageContainer } from "@/components/shared/module-page-container";
import { ReservationTable } from "@/features/reservations/components/reservation-table";

export const metadata: Metadata = {
  title: "Reservations",
};

export default function ReservationListPage() {
  return (
    <ModulePageContainer
      title="Reservations"
      description="Manage product reservations."
      actions={
        <Button asChild>
          <Link href="/reservations/new">
            <Plus className="size-4" />
            New ReservationsSingular
          </Link>
        </Button>
      }
    >
      <ReservationTable />
    </ModulePageContainer>
  );
}
