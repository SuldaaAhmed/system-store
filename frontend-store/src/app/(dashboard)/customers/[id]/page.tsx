import type { Metadata } from "next";
import { CustomerDetails } from "@/features/customers/components/customer-details";

export const metadata: Metadata = {
  title: "CustomersSingular details",
};

export default async function CustomerDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <CustomerDetails id={id} />;
}
