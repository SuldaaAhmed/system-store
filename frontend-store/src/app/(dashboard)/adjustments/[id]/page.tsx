import type { Metadata } from "next";
import { AdjustmentDetails } from "@/features/adjustments/components/adjustment-details";
import { AdjustmentActions } from "@/features/adjustments/components/adjustment-actions";

export const metadata: Metadata = {
  title: "AdjustmentsSingular details",
};

export default async function AdjustmentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <div className="space-y-6">
      <AdjustmentActions adjustmentId={id} />
      <AdjustmentDetails id={id} />
    </div>
  );
}
