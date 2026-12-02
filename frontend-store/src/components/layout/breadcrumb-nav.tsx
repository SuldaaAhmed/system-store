"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronRight, Home } from "lucide-react";
import { cn } from "@/lib/utils";
import type { BreadcrumbItem } from "@/types/common.types";

const LABELS: Record<string, string> = {
  dashboard: "Dashboard",
  categories: "Categories",
  products: "Products",
  customers: "Customers",
  users: "Users",
  roles: "Roles",
  permissions: "Permissions",
  inventory: "Inventory",
  "stock-in": "Stock In",
  "stock-out": "Stock Out",
  deliveries: "Deliveries",
  "delivery-staff": "Delivery Staff",
  verification: "Verification",
  reservations: "Reservations",
  adjustments: "Adjustments",
  "damaged-products": "Damaged Products",
  notifications: "Notifications",
  "activity-logs": "Activity Logs",
  reports: "Reports",
  settings: "Settings",
  profile: "Profile",
  new: "New",
  edit: "Edit",
  history: "History",
  "low-stock": "Low Stock",
  "out-of-stock": "Out of Stock",
};

function labelFor(segment: string) {
  if (LABELS[segment]) return LABELS[segment];
  if (/^[0-9a-f-]{8,}$/i.test(segment)) return "Details";
  return segment
    .replace(/[-_]/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

export function BreadcrumbNav({
  items,
  className,
}: {
  items?: BreadcrumbItem[];
  className?: string;
}) {
  const pathname = usePathname();

  const generated = React.useMemo<BreadcrumbItem[]>(() => {
    if (items?.length) return items;
    const segments = pathname.split("/").filter(Boolean);
    return segments.map((segment, index) => ({
      label: labelFor(segment),
      href:
        index === segments.length - 1
          ? undefined
          : `/${segments.slice(0, index + 1).join("/")}`,
    }));
  }, [items, pathname]);

  return (
    <nav aria-label="Breadcrumb" className={cn("flex items-center gap-1.5 text-sm", className)}>
      <Link
        href="/dashboard"
        className="flex items-center text-muted-foreground transition-colors hover:text-foreground"
      >
        <Home className="size-4" />
        <span className="sr-only">Home</span>
      </Link>
      {generated.map((item, index) => (
        <React.Fragment key={`${item.label}-${index}`}>
          <ChevronRight className="size-3.5 text-muted-foreground" />
          {item.href ? (
            <Link
              href={item.href}
              className="text-muted-foreground transition-colors hover:text-foreground"
            >
              {item.label}
            </Link>
          ) : (
            <span className="font-medium text-foreground">{item.label}</span>
          )}
        </React.Fragment>
      ))}
    </nav>
  );
}