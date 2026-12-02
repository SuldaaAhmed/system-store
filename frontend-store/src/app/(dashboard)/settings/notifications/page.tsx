import type { Metadata } from "next";
import { ModulePageContainer } from "@/components/shared/module-page-container";
import { NotificationSettingsForm } from "@/features/settings/components/notification-settings-form";

export const metadata: Metadata = { title: "Notification Settings" };

export default function NotificationSettingsPage() {
  return (
    <ModulePageContainer
      title="Notification Settings"
      description="Choose which notifications you want to receive."
    >
      <NotificationSettingsForm />
    </ModulePageContainer>
  );
}

