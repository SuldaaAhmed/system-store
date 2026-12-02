"use client";

import Link from "next/link";
import { ArrowRight, History } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/shared/empty-state";
import { formatRelativeTime } from "@/lib/formatters";
import { useRecentActivities } from "../hooks/use-dashboard";

export function RecentActivities() {
  const { data, isLoading } = useRecentActivities();
  const activities = data ?? [];

  return (
    <Card className="h-full">
      <CardHeader className="flex flex-row items-center justify-between space-y-0">
        <CardTitle className="flex items-center gap-2">
          <History className="size-4 text-muted-foreground" />
          Recent activity
        </CardTitle>
        <Button variant="ghost" size="sm" asChild>
          <Link href="/activity-logs">
            View all
            <ArrowRight className="size-4" />
          </Link>
        </Button>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 5 }).map((_, index) => (
              <Skeleton key={index} className="h-10 w-full" />
            ))}
          </div>
        ) : activities.length === 0 ? (
          <EmptyState
            title="No recent activity"
            description="Actions performed in the system will appear here."
          />
        ) : (
          <ul className="space-y-4">
            {activities.map((activity) => (
              <li key={activity.id} className="flex gap-3">
                <span className="mt-1.5 size-2 shrink-0 rounded-full bg-primary" />
                <div className="min-w-0 space-y-0.5">
                  <p className="text-sm">
                    <span className="font-medium">{activity.userName ?? "System"}</span>{" "}
                    <span className="text-muted-foreground">{activity.description}</span>
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {activity.module} · {formatRelativeTime(activity.createdAt)}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}