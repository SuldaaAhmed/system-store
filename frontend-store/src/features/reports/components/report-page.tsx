"use client";

import * as React from "react";
import { ReportHeader } from "./report-header";
import { ReportFilters } from "./report-filters";
import { ReportTable } from "./report-table";
import { REPORT_DEFINITIONS } from "../report-definitions";
import { useReport } from "../hooks/use-reports";
import type { ReportFilters as ReportFiltersType, ReportType } from "../types/report.types";
import type { ReportKey } from "@/services/reports.service";

export function ReportPage({ type }: { type: ReportType }) {
  const definition = REPORT_DEFINITIONS[type];
  const [filters, setFilters] = React.useState<ReportFiltersType>({ page: 1, limit: 10 });
  const { data, isLoading } = useReport(type as ReportKey, filters);

  const rows = data?.data ?? [];
  const total = data?.meta?.total ?? rows.length;

  return (
    <div className="space-y-6">
      <ReportHeader
        title={definition.title}
        description={definition.description}
        pdfOptions={{
          title: definition.title,
          subtitle: definition.description,
          columns: definition.columns.map((column) => ({
            header: column.label,
            dataKey: column.key,
          })),
          rows,
          fileName: `${type}-report.pdf`,
        }}
      />
      <ReportFilters
        value={filters}
        onChange={setFilters}
        statusOptions={[
          { label: "Active", value: "active" },
          { label: "Pending", value: "pending" },
          { label: "Approved", value: "approved" },
          { label: "Completed", value: "completed" },
          { label: "Cancelled", value: "cancelled" },
        ]}
      />
      <ReportTable
        columns={definition.columns}
        rows={rows}
        loading={isLoading}
        page={filters.page ?? 1}
        pageSize={filters.limit ?? 10}
        total={total}
        onPageChange={(page) => setFilters((current) => ({ ...current, page }))}
        onPageSizeChange={(limit) => setFilters((current) => ({ ...current, limit, page: 1 }))}
      />
    </div>
  );
}

export { ReportPage as ReportView };