"use client";

import { useQuery } from "@tanstack/react-query";
import { dashboardService } from "@/services/dashboard.service";
import type { ListParams } from "@/types/api.types";

export const dashboardKeys = {
  all: ["dashboard"] as const,
  overview: () => [...dashboardKeys.all, "overview"] as const,
  charts: () => [...dashboardKeys.all, "charts"] as const,
  stockOverview: () => [...dashboardKeys.all, "stock-overview"] as const,
  stockMovements: (params?: ListParams) =>
    [...dashboardKeys.all, "stock-movements", params ?? {}] as const,
  lowStock: () => [...dashboardKeys.all, "low-stock"] as const,
  recentActivities: () => [...dashboardKeys.all, "recent-activities"] as const,
};

export function useDashboardOverview() {
  return useQuery({
    queryKey: dashboardKeys.overview(),
    queryFn: () => dashboardService.overview(),
  });
}

export function useDashboardCharts() {
  return useQuery({
    queryKey: dashboardKeys.charts(),
    queryFn: () => dashboardService.charts(),
  });
}

export function useInventorySummary() {
  return useQuery({
    queryKey: dashboardKeys.stockOverview(),
    queryFn: () => dashboardService.stockOverview(),
  });
}

export function useStockMovements(params?: ListParams) {
  return useQuery({
    queryKey: dashboardKeys.stockMovements(params),
    queryFn: () => dashboardService.stockMovements(params),
  });
}

export function useLowStockItems() {
  return useQuery({
    queryKey: dashboardKeys.lowStock(),
    queryFn: () => dashboardService.lowStock(),
  });
}

export function useRecentActivities() {
  return useQuery({
    queryKey: dashboardKeys.recentActivities(),
    queryFn: () => dashboardService.recentActivities(),
  });
}