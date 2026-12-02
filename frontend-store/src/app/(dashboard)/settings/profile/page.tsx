import type { Metadata } from "next";
import { ModulePageContainer } from "@/components/shared/module-page-container";
import { ProfileSettingsForm } from "@/features/settings/components/profile-settings-form";

export const metadata: Metadata = { title: "Profile Settings" };

export default function ProfileSettingsPage() {
  return (
    <ModulePageContainer
      title="Profile"
      description="Manage your personal information and avatar."
    >
      <ProfileSettingsForm />
    </ModulePageContainer>
  );
}

