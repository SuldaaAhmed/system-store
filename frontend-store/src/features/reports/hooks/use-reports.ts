"use client";

import { useQuery } from "@tanstack/react-query";
import { reportsService, type ReportKey } from "@/services/reports.service";
import type { ReportFilters } from "../types/report.types";

export const reportKeys = {
  all: ["reports"] as const,
  overview: () => [...reportKeys.all, "overview"] as const,
  detail: (type: ReportKey, filters?: ReportFilters) =>
    [...reportKeys.all, type, filters ?? {}] as const,
};

export function useReportsOverview() {
  return useQuery({
    queryKey: reportKeys.overview(),
    queryFn: () => reportsService.overview(),
  });
}

export function useReport(type: ReportKey, filters?: ReportFilters) {
  return useQuery({
    queryKey: reportKeys.detail(type, filters),
    queryFn: () => reportsService.get(type, filters),
  });
}