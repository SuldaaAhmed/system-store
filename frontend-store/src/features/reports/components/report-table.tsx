"use client";

import * as React from "react";
import { DataTable } from "@/components/shared/data-table";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { formatCurrency, formatDate, formatDateTime, formatNumber } from "@/lib/formatters";
import type { ReportColumn } from "../types/report.types";

export interface ReportTableProps {
  columns: ReportColumn[];
  rows: Record<string, unknown>[];
  loading?: boolean;
  page?: number;
  pageSize?: number;
  total?: number;
  onPageChange?: (page: number) => void;
  onPageSizeChange?: (size: number) => void;
}

function renderValue(value: unknown, format?: ReportColumn["format"]) {
  if (value === null || value === undefined || value === "") return "—";
  switch (format) {
    case "currency":
      return formatCurrency(Number(value));
    case "number":
      return formatNumber(Number(value));
    case "date":
      return formatDate(String(value));
    case "datetime":
      return formatDateTime(String(value));
    case "status":
      return <StatusBadge status={String(value)} />;
    default:
      return String(value);
  }
}

export function ReportTable({
  columns,
  rows,
  loading,
  page = 1,
  pageSize = 10,
  total = 0,
  onPageChange,
  onPageSizeChange,
}: ReportTableProps) {
  const tableColumns = React.useMemo(
    () =>
      columns.map((column) => ({
        accessorKey: column.key,
        header: column.label,
        cell: ({ row }: { row: { original: Record<string, unknown> } }) => (
          <span className={column.align === "right" ? "block text-right" : undefined}>
            {renderValue(row.original[column.key], column.format)}
          </span>
        ),
      })),
    [columns],
  );

  if (!loading && rows.length === 0) {
    return (
      <EmptyState
        title="No report data"
        description="Adjust the filters or date range to generate this report."
      />
    );
  }

  return (
    <DataTable
      columns={tableColumns}
      data={rows}
      loading={loading}
      page={page}
      pageSize={pageSize}
      total={total}
      onPageChange={onPageChange}
      onPageSizeChange={onPageSizeChange}
      emptyTitle="No report data"
      emptyDescription="Adjust the filters or date range to generate this report."
    />
  );
}

export { ReportTable as Table };