"use client";

import { useQuery } from "@tanstack/react-query";
import { activityLogsService } from "@/services/activity-logs.service";
import type { ListParams } from "@/types/api.types";

export const activityLogKeys = {
  all: ["activity-logs"] as const,
  list: (params?: ListParams) => [...activityLogKeys.all, "list", params ?? {}] as const,
  detail: (id: string) => [...activityLogKeys.all, "detail", id] as const,
};

export function useActivityLogs(params?: ListParams) {
  return useQuery({
    queryKey: activityLogKeys.list(params),
    queryFn: () => activityLogsService.list(params),
  });
}

export function useActivityLog(id?: string) {
  return useQuery({
    queryKey: activityLogKeys.detail(id ?? ""),
    queryFn: () => activityLogsService.get(id as string),
    enabled: Boolean(id),
  });
}