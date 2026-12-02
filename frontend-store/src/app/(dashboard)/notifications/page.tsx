import type { Metadata } from "next";
import { ModulePageContainer } from "@/components/shared/module-page-container";
import { NotificationList } from "@/features/notifications/components/notification-list";

export const metadata: Metadata = { title: "Notifications" };

export default function NotificationsPage() {
  return (
    <ModulePageContainer
      title="Notifications"
      description="Stay on top of stock alerts, deliveries and approvals."
    >
      <NotificationList />
    </ModulePageContainer>
  );
}

