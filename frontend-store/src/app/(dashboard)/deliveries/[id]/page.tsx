import type { Metadata } from "next";
import { DeliveryDetails } from "@/features/deliveries/components/delivery-details";
import { DeliveryStatusControl } from "@/features/deliveries/components/delivery-status-control";

export const metadata: Metadata = { title: "Delivery Details" };

export default async function DeliveryDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <div className="space-y-6">
      <DeliveryStatusControl deliveryId={id} />
      <DeliveryDetails id={id} />
    </div>
  );
}

