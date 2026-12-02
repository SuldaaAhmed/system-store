"use client";

import * as React from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "@/components/shared/data-table";
import { Badge } from "@/components/ui/badge";
import { usePagination } from "@/hooks/use-pagination";
import { formatDateTime } from "@/lib/formatters";
import { useActivityLogs } from "../hooks/use-activity-logs";
import type { ActivityLog } from "../types/activity-log.types";

export function ActivityLogTable() {
  const { page, limit, search, setPage, setLimit, setSearch, setTotal, params } = usePagination();
  const { data, isLoading } = useActivityLogs(params);

  React.useEffect(() => {
    if (data?.meta?.total !== undefined) setTotal(data.meta.total);
  }, [data, setTotal]);

  const columns = React.useMemo<ColumnDef<ActivityLog>[]>(
    () => [
      {
        accessorKey: "createdAt",
        header: "Date",
        cell: ({ row }) => formatDateTime(row.original.createdAt),
      },
      {
        accessorKey: "userName",
        header: "User",
        cell: ({ row }) => row.original.userName ?? "System",
      },
      {
        accessorKey: "module",
        header: "Module",
        cell: ({ row }) => <Badge variant="secondary">{row.original.module}</Badge>,
      },
      { accessorKey: "action", header: "Action" },
      {
        accessorKey: "description",
        header: "Description",
        cell: ({ row }) => (
          <span className="line-clamp-1 max-w-md">{row.original.description}</span>
        ),
      },
      {
        accessorKey: "ipAddress",
        header: "IP address",
        cell: ({ row }) => row.original.ipAddress ?? "—",
      },
    ],
    [],
  );

  return (
    <DataTable
      columns={columns}
      data={data?.data ?? []}
      loading={isLoading}
      page={page}
      pageSize={limit}
      total={data?.meta?.total ?? 0}
      onPageChange={setPage}
      onPageSizeChange={(size) => {
        setLimit(size);
        setPage(1);
      }}
      search={search}
      onSearchChange={(value) => {
        setSearch(value);
        setPage(1);
      }}
      searchPlaceholder="Search activity logs..."
      emptyTitle="No activity recorded"
      emptyDescription="System activity will be recorded here."
    />
  );
}