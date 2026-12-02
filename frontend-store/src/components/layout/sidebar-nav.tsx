"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown } from "lucide-react";
import { navigationConfig } from "@/config/navigation";
import { usePermissions } from "@/hooks/use-permissions";
import { cn } from "@/lib/utils";
import type { NavItem } from "@/types/navigation.types";

function isActivePath(pathname: string, href: string) {
  if (href === "/dashboard") return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

function NavLink({ item, onNavigate }: { item: NavItem; onNavigate?: () => void }) {
  const pathname = usePathname();
  const { can } = usePermissions();
  const [open, setOpen] = React.useState(false);

  if (item.permission && !can(item.permission)) return null;

  const active = isActivePath(pathname, item.href);
  const Icon = item.icon;

  if (item.children?.length) {
    return (
      <div>
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          className={cn(
            "flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
            active
              ? "bg-sidebar-foreground/10 text-sidebar-foreground"
              : "text-sidebar-foreground/70 hover:bg-sidebar-foreground/5 hover:text-sidebar-foreground",
          )}
        >
          {Icon ? <Icon className="size-4" /> : null}
          <span className="flex-1 text-left">{item.title}</span>
          <ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} />
        </button>
        {open ? (
          <div className="ml-6 mt-1 space-y-1 border-l border-sidebar-border pl-3">
            {item.children.map((child) => (
              <NavLink key={child.href} item={child} onNavigate={onNavigate} />
            ))}
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      className={cn(
        "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
        active
          ? "bg-sidebar-foreground/10 text-sidebar-foreground"
          : "text-sidebar-foreground/70 hover:bg-sidebar-foreground/5 hover:text-sidebar-foreground",
      )}
    >
      {Icon ? <Icon className="size-4" /> : null}
      <span className="flex-1">{item.title}</span>
      {item.badge ? (
        <span className="rounded-full bg-primary px-2 py-0.5 text-xs text-primary-foreground">
          {item.badge}
        </span>
      ) : null}
    </Link>
  );
}

export function SidebarNav({ onNavigate }: { onNavigate?: () => void }) {
  const { can } = usePermissions();

  return (
    <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-4">
      {navigationConfig.groups.map((group) => {
        const visibleItems = group.items.filter(
          (item) => !item.permission || can(item.permission),
        );
        if (!visibleItems.length) return null;
        return (
          <div key={group.title} className="space-y-1">
            <p className="px-3 pb-1 text-xs font-semibold uppercase tracking-wider text-sidebar-foreground/50">
              {group.title}
            </p>
            {visibleItems.map((item) => (
              <NavLink key={item.href} item={item} onNavigate={onNavigate} />
            ))}
          </div>
        );
      })}
    </nav>
  );
}

export { NavLink };