import type { Metadata } from "next";
import { ReservationDetails } from "@/features/reservations/components/reservation-details";
import { ReservationActions } from "@/features/reservations/components/reservation-actions";

export const metadata: Metadata = {
  title: "ReservationsSingular details",
};

export default async function ReservationDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <div className="space-y-6">
      <ReservationActions reservationId={id} />
      <ReservationDetails id={id} />
    </div>
  );
}
