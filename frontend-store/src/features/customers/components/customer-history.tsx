"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "@/components/shared/data-table";
import { StatusBadge } from "@/components/shared/status-badge";
import { usePagination } from "@/hooks/use-pagination";
import { formatCurrency, formatDateTime } from "@/lib/formatters";
import { customersService } from "@/services/customers.service";
import type { CustomerHistoryEntry } from "../types/customer.types";

export function CustomerHistory({ customerId }: { customerId: string }) {
  const { page, limit, setPage, setLimit, setTotal, params } = usePagination();
  const { data, isLoading } = useQuery({
    queryKey: ["customers", customerId, "history", params],
    queryFn: () => customersService.history(customerId, params),
    enabled: Boolean(customerId),
  });

  React.useEffect(() => {
    if (data?.meta?.total !== undefined) setTotal(data.meta.total);
  }, [data, setTotal]);

  const columns = React.useMemo<ColumnDef<CustomerHistoryEntry>[]>(
    () => [
      {
        accessorKey: "createdAt",
        header: "Date",
        cell: ({ row }) => formatDateTime(row.original.createdAt),
      },
      { accessorKey: "referenceNumber", header: "Reference" },
      { accessorKey: "type", header: "Type" },
      {
        accessorKey: "amount",
        header: "Amount",
        cell: ({ row }) => formatCurrency(row.original.amount),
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
      emptyTitle="No customer history"
      emptyDescription="Transactions for this customer will appear here."
    />
  );
}