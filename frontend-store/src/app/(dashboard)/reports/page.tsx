import type { Metadata } from "next";
import { ModulePageContainer } from "@/components/shared/module-page-container";
import { ReportsOverview } from "@/features/reports/components/reports-overview";

export const metadata: Metadata = { title: "Reports" };

export default function ReportsPage() {
  return (
    <ModulePageContainer
      title="Reports"
      description="Generate, preview and export reports across every module."
    >
      <ReportsOverview />
    </ModulePageContainer>
  );
}

