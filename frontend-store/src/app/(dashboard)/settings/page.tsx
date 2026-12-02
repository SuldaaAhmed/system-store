import type { Metadata } from "next";
import Link from "next/link";
import { Bell, ChevronRight, User } from "lucide-react";
import { ModulePageContainer } from "@/components/shared/module-page-container";
import { StoreSettingsForm } from "@/features/settings/components/store-settings-form";
import { Card, CardContent } from "@/components/ui/card";

export const metadata: Metadata = { title: "Settings" };

const links = [
  {
    href: "/settings/profile",
    title: "Profile",
    description: "Update your personal information and avatar.",
    icon: User,
  },
  {
    href: "/settings/notifications",
    title: "Notifications",
    description: "Choose which alerts and updates you receive.",
    icon: Bell,
  },
];

export default function SettingsPage() {
  return (
    <ModulePageContainer
      title="Settings"
      description="Configure your store, profile and notification preferences."
    >
      <div className="grid gap-4 md:grid-cols-2">
        {links.map((link) => (
          <Link key={link.href} href={link.href} className="group">
            <Card className="transition-colors group-hover:border-primary/50">
              <CardContent className="flex items-center gap-4 p-5">
                <div className="flex size-10 items-center justify-center rounded-lg bg-muted">
                  <link.icon className="size-5" />
                </div>
                <div className="flex-1">
                  <p className="font-medium">{link.title}</p>
                  <p className="text-sm text-muted-foreground">{link.description}</p>
                </div>
                <ChevronRight className="size-4 text-muted-foreground" />
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
      <StoreSettingsForm />
    </ModulePageContainer>
  );
}

