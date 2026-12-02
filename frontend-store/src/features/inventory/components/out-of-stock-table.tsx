"use client";

import * as React from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "@/components/shared/data-table";
import { usePagination } from "@/hooks/use-pagination";
import { formatDateTime, formatNumber } from "@/lib/formatters";
import { useOutOfStock } from "../hooks/use-inventory";
import type { InventoryItem } from "../types/inventory.types";

export function OutOfStockTable() {
  const { page, limit, search, setPage, setLimit, setSearch, setTotal, params } = usePagination();
  const { data, isLoading } = useOutOfStock(params);

  React.useEffect(() => {
    if (data?.meta?.total !== undefined) setTotal(data.meta.total);
  }, [data, setTotal]);

  const columns = React.useMemo<ColumnDef<InventoryItem>[]>(
    () => [
      { accessorKey: "productName", header: "Product" },
      { accessorKey: "sku", header: "SKU" },
      {
        accessorKey: "categoryName",
        header: "Category",
        cell: ({ row }) => row.original.categoryName ?? "—",
      },
      {
        accessorKey: "quantity",
        header: "On hand",
        cell: ({ row }) => (
          <span className="font-medium text-destructive">
            {formatNumber(row.original.quantity)} {row.original.unit}
          </span>
        ),
      },
      {
        accessorKey: "lastRestockedAt",
        header: "Last restocked",
        cell: ({ row }) => formatDateTime(row.original.lastRestockedAt),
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
      searchPlaceholder="Search out of stock..."
      emptyTitle="No out of stock products"
      emptyDescription="Products that run out of stock will appear here."
    />
  );
}