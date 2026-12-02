import type { Metadata } from "next";
import { ReportPage } from "@/features/reports/components/report-page";

export const metadata: Metadata = { title: "Deliveries Report" };

export default function DeliveriesReportPage() {
  return <ReportPage type="deliveries" />;
}

