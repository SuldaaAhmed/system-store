import type { Metadata } from "next";
import { ReportPage } from "@/features/reports/components/report-page";

export const metadata: Metadata = { title: "StockIn Report" };

export default function StockInReportPage() {
  return <ReportPage type="stock-in" />;
}

