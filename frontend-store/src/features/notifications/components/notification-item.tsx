"use client";

import Link from "next/link";
import { AlertTriangle, Bell, CheckCircle2, Info, PackageX, Truck } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatRelativeTime } from "@/lib/formatters";
import type { Notification } from "../types/notification.types";

const ICONS = {
  info: Info,
  success: CheckCircle2,
  warning: AlertTriangle,
  error: AlertTriangle,
  low_stock: AlertTriangle,
  out_of_stock: PackageX,
  delivery: Truck,
  reservation: Bell,
  verification: CheckCircle2,
} as const;

export function NotificationItem({
  notification,
  onRead,
  compact = false,
}: {
  notification: Notification;
  onRead?: (id: string) => void;
  compact?: boolean;
}) {
  const Icon = ICONS[notification.type] ?? Bell;
  const content = (
    <div
      className={cn(
        "flex gap-3 rounded-md p-3 transition-colors",
        !notification.isRead && "bg-accent/50",
        "hover:bg-accent",
      )}
    >
      <div className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-muted">
        <Icon className="size-4" />
      </div>
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex items-start justify-between gap-2">
          <p className={cn("text-sm", !notification.isRead && "font-semibold")}>
            {notification.title}
          </p>
          {!notification.isRead ? (
            <span className="mt-1.5 size-2 shrink-0 rounded-full bg-primary" />
          ) : null}
        </div>
        <p className="line-clamp-2 text-xs text-muted-foreground">{notification.message}</p>
        <p className="text-xs text-muted-foreground">
          {formatRelativeTime(notification.createdAt)}
        </p>
      </div>
    </div>
  );

  const handleClick = () => {
    if (!notification.isRead) onRead?.(notification.id);
  };

  if (notification.link) {
    return (
      <Link href={notification.link} onClick={handleClick} className="block">
        {content}
      </Link>
    );
  }

  return (
    <button type="button" onClick={handleClick} className={cn("block w-full text-left", compact && "p-0")}>
      {content}
    </button>
  );
}