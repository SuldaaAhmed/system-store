import type { Metadata } from "next";
import { VerificationDetails } from "@/features/verification/components/verification-details";
import { VerificationActions } from "@/features/verification/components/verification-actions";

export const metadata: Metadata = { title: "Verification Details" };

export default async function VerificationDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <div className="space-y-6">
      <VerificationActions verificationId={id} />
      <VerificationDetails id={id} />
    </div>
  );
}

