"use client";

import * as React from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "@/components/shared/data-table";
import { usePagination } from "@/hooks/use-pagination";
import { formatNumber } from "@/lib/formatters";
import { useLowStock } from "../hooks/use-inventory";
import type { InventoryItem } from "../types/inventory.types";

export function LowStockTable() {
  const { page, limit, search, setPage, setLimit, setSearch, setTotal, params } = usePagination();
  const { data, isLoading } = useLowStock(params);

  React.useEffect(() => {
    if (data?.meta?.total !== undefined) setTotal(data.meta.total);
  }, [data, setTotal]);

  const columns = React.useMemo<ColumnDef<InventoryItem>[]>(
    () => [
      { accessorKey: "productName", header: "Product" },
      { accessorKey: "sku", header: "SKU" },
      {
        accessorKey: "quantity",
        header: "On hand",
        cell: ({ row }) => (
          <span className="font-medium text-warning">
            {formatNumber(row.original.quantity)} {row.original.unit}
          </span>
        ),
      },
      {
        accessorKey: "reorderLevel",
        header: "Reorder level",
        cell: ({ row }) => formatNumber(row.original.reorderLevel),
      },
      {
        accessorKey: "availableQuantity",
        header: "Available",
        cell: ({ row }) => formatNumber(row.original.availableQuantity),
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
      searchPlaceholder="Search low stock..."
      emptyTitle="No low stock products"
      emptyDescription="Products below their reorder level will appear here."
    />
  );
}