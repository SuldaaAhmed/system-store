"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "@/components/shared/data-table";
import { Badge } from "@/components/ui/badge";
import { usePagination } from "@/hooks/use-pagination";
import { formatDateTime, formatNumber } from "@/lib/formatters";
import { productsService } from "@/services/products.service";
import type { ProductHistoryEntry } from "../types/product.types";

export function ProductHistory({ productId }: { productId: string }) {
  const { page, limit, setPage, setLimit, setTotal, params } = usePagination();
  const { data, isLoading } = useQuery({
    queryKey: ["products", productId, "history", params],
    queryFn: () => productsService.history(productId, params),
    enabled: Boolean(productId),
  });

  React.useEffect(() => {
    if (data?.meta?.total !== undefined) setTotal(data.meta.total);
  }, [data, setTotal]);

  const columns = React.useMemo<ColumnDef<ProductHistoryEntry>[]>(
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
        accessorKey: "quantity",
        header: "Quantity",
        cell: ({ row }) => formatNumber(row.original.quantity),
      },
      {
        accessorKey: "balanceAfter",
        header: "Balance after",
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
      emptyTitle="No history yet"
      emptyDescription="Stock movements for this product will appear here."
    />
  );
}