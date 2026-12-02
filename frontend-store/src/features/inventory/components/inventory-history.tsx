"use client";

import * as React from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "@/components/shared/data-table";
import { Badge } from "@/components/ui/badge";
import { usePagination } from "@/hooks/use-pagination";
import { formatDateTime, formatNumber } from "@/lib/formatters";
import { useInventoryHistory } from "../hooks/use-inventory";
import type { InventoryHistoryEntry } from "../types/inventory.types";

export function InventoryHistory({ productId }: { productId?: string }) {
  const { page, limit, search, setPage, setLimit, setSearch, setTotal, params } = usePagination();
  const { data, isLoading } = useInventoryHistory({ ...params, productId });

  React.useEffect(() => {
    if (data?.meta?.total !== undefined) setTotal(data.meta.total);
  }, [data, setTotal]);

  const columns = React.useMemo<ColumnDef<InventoryHistoryEntry>[]>(
    () => [
      {
        accessorKey: "createdAt",
        header: "Date",
        cell: ({ row }) => formatDateTime(row.original.createdAt),
      },
      { accessorKey: "referenceNumber", header: "Reference" },
      {
        accessorKey: "type",
        header: "Type",
        cell: ({ row }) => <Badge variant="secondary">{row.original.type}</Badge>,
      },
      {
        accessorKey: "quantityIn",
        header: "In",
        cell: ({ row }) => (
          <span className="text-success">+{formatNumber(row.original.quantityIn)}</span>
        ),
      },
      {
        accessorKey: "quantityOut",
        header: "Out",
        cell: ({ row }) => (
          <span className="text-destructive">-{formatNumber(row.original.quantityOut)}</span>
        ),
      },
      {
        accessorKey: "balanceAfter",
        header: "Balance",
        cell: ({ row }) => formatNumber(row.original.balanceAfter),
      },
      {
        accessorKey: "notes",
        header: "Notes",
        cell: ({ row }) => row.original.notes ?? "—",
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
      searchPlaceholder="Search history..."
      emptyTitle="No movements recorded"
      emptyDescription="Stock movements for this product will appear here."
    />
  );
}