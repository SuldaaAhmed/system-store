"use client";

import * as React from "react";
import { CheckCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { usePagination } from "@/hooks/use-pagination";
import {
  useMarkAllNotificationsAsRead,
  useMarkNotificationAsRead,
  useNotifications,
} from "../hooks/use-notifications";
import { NotificationItem } from "./notification-item";

export function NotificationList() {
  const { page, limit, setPage, setTotal, params } = usePagination({ initialLimit: 20 });
  const { data, isLoading, isError, refetch } = useNotifications(params);
  const markAsRead = useMarkNotificationAsRead();
  const markAllAsRead = useMarkAllNotificationsAsRead();

  React.useEffect(() => {
    if (data?.meta?.total !== undefined) setTotal(data.meta.total);
  }, [data, setTotal]);

  if (isError) return <ErrorState onRetry={() => refetch()} />;

  const notifications = data?.data ?? [];
  const totalPages = data?.meta?.totalPages ?? 1;

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0">
        <CardTitle>All notifications</CardTitle>
        <Button
          variant="outline"
          size="sm"
          onClick={() => markAllAsRead.mutate()}
          loading={markAllAsRead.isPending}
        >
          <CheckCheck className="size-4" />
          Mark all as read
        </Button>
      </CardHeader>
      <CardContent className="space-y-1">
        {isLoading ? (
          Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} className="h-16 w-full" />
          ))
        ) : notifications.length === 0 ? (
          <EmptyState
            title="You're all caught up"
            description="New notifications will appear here."
          />
        ) : (
          notifications.map((notification) => (
            <NotificationItem
              key={notification.id}
              notification={notification}
              onRead={(id) => markAsRead.mutate(id)}
            />
          ))
        )}

        {totalPages > 1 ? (
          <div className="flex items-center justify-between pt-4">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage(page - 1)}
            >
              Previous
            </Button>
            <span className="text-sm text-muted-foreground">
              Page {page} of {totalPages}
            </span>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= totalPages}
              onClick={() => setPage(page + 1)}
            >
              Next
            </Button>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}

export { NotificationList as NotificationsList };