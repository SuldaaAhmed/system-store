import type { Metadata } from "next";
import { ReportPage } from "@/features/reports/components/report-page";

export const metadata: Metadata = { title: "DamagedProducts Report" };

export default function DamagedProductsReportPage() {
  return <ReportPage type="damaged-products" />;
}

