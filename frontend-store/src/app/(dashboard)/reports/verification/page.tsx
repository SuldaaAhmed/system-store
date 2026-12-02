import type { Metadata } from "next";
import { ReportPage } from "@/features/reports/components/report-page";

export const metadata: Metadata = { title: "Verification Report" };

export default function VerificationReportPage() {
  return <ReportPage type="verification" />;
}

