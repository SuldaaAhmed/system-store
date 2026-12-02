"use client";

import { LogOut } from "lucide-react";
import { UserAvatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/providers/auth-provider";

export function SidebarUser() {
  const { user, logout } = useAuth();

  if (!user) return null;

  return (
    <div className="border-t border-sidebar-border p-3">
      <div className="flex items-center gap-3 rounded-md p-2">
        <UserAvatar name={user.name} src={user.avatar} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{user.name}</p>
          <p className="truncate text-xs text-sidebar-foreground/60">{user.email}</p>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-8 text-sidebar-foreground/70"
          onClick={() => void logout()}
        >
          <LogOut className="size-4" />
          <span className="sr-only">Log out</span>
        </Button>
      </div>
    </div>
  );
}