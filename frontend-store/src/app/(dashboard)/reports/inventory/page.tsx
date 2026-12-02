import type { Metadata } from "next";
import { ReportPage } from "@/features/reports/components/report-page";

export const metadata: Metadata = { title: "Inventory Report" };

export default function InventoryReportPage() {
  return <ReportPage type="inventory" />;
}

