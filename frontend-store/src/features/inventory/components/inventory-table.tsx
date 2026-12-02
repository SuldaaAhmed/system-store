"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "@/components/shared/data-table";
import { StatusBadge } from "@/components/shared/status-badge";
import { usePagination } from "@/hooks/use-pagination";
import { formatNumber } from "@/lib/formatters";
import { useInventory } from "../hooks/use-inventory";
import type { InventoryItem } from "../types/inventory.types";

export function InventoryTable() {
  const router = useRouter();
  const { page, limit, search, setPage, setLimit, setSearch, setTotal, params } = usePagination();
  const { data, isLoading } = useInventory(params);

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
        cell: ({ row }) => `${formatNumber(row.original.quantity)} ${row.original.unit}`,
      },
      {
        accessorKey: "reservedQuantity",
        header: "Reserved",
        cell: ({ row }) => formatNumber(row.original.reservedQuantity),
      },
      {
        accessorKey: "availableQuantity",
        header: "Available",
        cell: ({ row }) => formatNumber(row.original.availableQuantity),
      },
      {
        accessorKey: "status",
        header: "Status",
        cell: ({ row }) => <StatusBadge status={row.original.status} />,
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
      searchPlaceholder="Search inventory..."
      onRowClick={(row) => router.push(`/inventory/${row.original.productId}`)}
      rowClassName="cursor-pointer"
    />
  );
}