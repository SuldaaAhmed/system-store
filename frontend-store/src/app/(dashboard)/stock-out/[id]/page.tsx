import type { Metadata } from "next";
import { StockOutDetails } from "@/features/stock-out/components/stock-out-details";

export const metadata: Metadata = { title: "Stock Out Details" };

export default async function StockOutDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <StockOutDetails id={id} />;
}

