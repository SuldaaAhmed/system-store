import type { Metadata } from "next";
import { ReportPage } from "@/features/reports/components/report-page";

export const metadata: Metadata = { title: "StockOut Report" };

export default function StockOutReportPage() {
  return <ReportPage type="stock-out" />;
}

