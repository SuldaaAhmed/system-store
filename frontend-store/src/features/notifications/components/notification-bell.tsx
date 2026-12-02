"use client";

import Link from "next/link";
import { Bell } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/shared/empty-state";
import {
  useMarkNotificationAsRead,
  useNotifications,
  useUnreadCount,
} from "../hooks/use-notifications";
import { NotificationItem } from "./notification-item";

export function NotificationBell() {
  const { data: unread } = useUnreadCount();
  const { data, isLoading } = useNotifications({ limit: 5, sortBy: "createdAt", sortOrder: "desc" });
  const markAsRead = useMarkNotificationAsRead();
  const count = unread?.count ?? 0;
  const notifications = data?.data ?? [];

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="relative">
          <Bell className="size-5" />
          {count > 0 ? (
            <span className="absolute -right-0.5 -top-0.5 flex min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-semibold text-destructive-foreground">
              {count > 99 ? "99+" : count}
            </span>
          ) : null}
          <span className="sr-only">Notifications</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80 p-0">
        <DropdownMenuLabel className="flex items-center justify-between px-4 py-3">
          <span>Notifications</span>
          {count > 0 ? (
            <span className="text-xs font-normal text-muted-foreground">{count} unread</span>
          ) : null}
        </DropdownMenuLabel>
        <DropdownMenuSeparator className="m-0" />
        <div className="max-h-96 overflow-y-auto p-1">
          {isLoading ? (
            <div className="space-y-2 p-2">
              {Array.from({ length: 3 }).map((_, index) => (
                <Skeleton key={index} className="h-14 w-full" />
              ))}
            </div>
          ) : notifications.length === 0 ? (
            <EmptyState
              title="No notifications"
              description="You're all caught up."
              className="py-6"
            />
          ) : (
            notifications.map((notification) => (
              <DropdownMenuItem key={notification.id} asChild className="p-0">
                <div>
                  <NotificationItem
                    notification={notification}
                    onRead={(id) => markAsRead.mutate(id)}
                  />
                </div>
              </DropdownMenuItem>
            ))
          )}
        </div>
        <DropdownMenuSeparator className="m-0" />
        <DropdownMenuItem asChild className="justify-center py-2.5 text-sm font-medium">
          <Link href="/notifications">View all notifications</Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}