"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { usePermissions } from "@/hooks/use-permissions";
import { navigationConfig } from "@/config/navigation";

export function SidebarMenu({ className }: { className?: string }) {
  const pathname = usePathname();
  const { can } = usePermissions();

  const items = navigationConfig.groups.flatMap((group) =>
    group.items.filter((item) => !item.permission || can(item.permission)),
  );

  return (
    <div className={cn("flex items-center gap-1 overflow-x-auto", className)}>
      {items.map((item) => {
        const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
              active
                ? "bg-accent text-accent-foreground"
                : "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
            )}
          >
            {item.title}
          </Link>
        );
      })}
    </div>
  );
}

export function SidebarMenuGroup({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1">
      <p className="px-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        {title}
      </p>
      {children}
    </div>
  );
}