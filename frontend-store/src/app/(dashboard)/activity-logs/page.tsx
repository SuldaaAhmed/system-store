import type { Metadata } from "next";
import { ModulePageContainer } from "@/components/shared/module-page-container";
import { ActivityLogTable } from "@/features/activity-logs/components/activity-log-table";

export const metadata: Metadata = { title: "Activity Logs" };

export default function ActivityLogsPage() {
  return (
    <ModulePageContainer
      title="Activity Logs"
      description="Audit every action performed in the system."
    >
      <ActivityLogTable />
    </ModulePageContainer>
  );
}

