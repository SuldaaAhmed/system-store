import type { Metadata } from "next";
import { StockInDetails } from "@/features/stock-in/components/stock-in-details";

export const metadata: Metadata = { title: "Stock In Details" };

export default async function StockInDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <StockInDetails id={id} />;
}

