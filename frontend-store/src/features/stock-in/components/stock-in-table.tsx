"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Eye, MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "@/components/shared/data-table";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useConfirm } from "@/hooks/use-confirm";
import { usePagination } from "@/hooks/use-pagination";
import { usePermissions } from "@/hooks/use-permissions";
import { PERMISSIONS } from "@/lib/permissions";
import { formatCurrency, formatDate } from "@/lib/formatters";
import { useStockInList, useDeleteStockIn } from "../hooks/use-stock-in";
import type { StockIn } from "../types/stock-in.types";

export function StockInTable() {
  const router = useRouter();
  const confirm = useConfirm();
  const { can } = usePermissions();
  const { page, limit, search, setPage, setLimit, setSearch, setTotal, params } = usePagination();
  const { data, isLoading } = useStockInList(params);
  const { mutate: deleteItem } = useDeleteStockIn();

  React.useEffect(() => {
    if (data?.meta?.total !== undefined) setTotal(data.meta.total);
  }, [data, setTotal]);

  const columns = React.useMemo<ColumnDef<StockIn>[]>(
    () => [
    {
      accessorKey: "type",
      header: "Type",
    },
    {
      accessorKey: "productId",
      header: "Product",
      cell: ({ row }) => row.original.productName ?? "—",
    },
    {
      accessorKey: "quantity",
      header: "Quantity",
    },
    {
      accessorKey: "unitCost",
      header: "Unit Cost",
      cell: ({ row }) => formatCurrency(row.original.unitCost),
    },
    {
      accessorKey: "supplier",
      header: "Supplier",
    },
    {
      id: "actions",
      header: "",
      cell: ({ row }) => (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="size-8">
              <MoreHorizontal className="size-4" />
              <span className="sr-only">Open actions</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => router.push(`/stock-in/${row.original.id}`)}>
              <Eye className="size-4" />
              View
            </DropdownMenuItem>
            {can(PERMISSIONS.STOCK_IN_UPDATE) ? (
              <DropdownMenuItem onClick={() => router.push(`/stock-in/${row.original.id}/edit`)}>
                <Pencil className="size-4" />
                Edit
              </DropdownMenuItem>
            ) : null}
            <DropdownMenuItem
              className="text-destructive focus:text-destructive"
              onClick={async () => {
                const ok = await confirm({
                  title: "Delete stock in?",
                  description: "This action cannot be undone.",
                  destructive: true,
                  confirmLabel: "Delete",
                });
                if (ok) deleteItem(row.original.id);
              }}
            >
              <Trash2 className="size-4" />
              Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ),
    },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [router, confirm, deleteItem],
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
      searchPlaceholder="Search stock-in..."
      toolbar={
        can(PERMISSIONS.STOCK_IN_CREATE)
          ? (
            <Button onClick={() => router.push("/stock-in/new")}>Add Stock In</Button>
          )
          : undefined
      }
    />
  );
}
