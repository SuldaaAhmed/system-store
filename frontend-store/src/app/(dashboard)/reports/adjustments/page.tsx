import type { Metadata } from "next";
import { ReportPage } from "@/features/reports/components/report-page";

export const metadata: Metadata = { title: "Adjustments Report" };

export default function AdjustmentsReportPage() {
  return <ReportPage type="adjustments" />;
}

