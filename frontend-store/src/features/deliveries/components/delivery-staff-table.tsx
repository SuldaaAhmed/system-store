"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { MoreHorizontal, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { DataTable } from "@/components/shared/data-table";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useConfirm } from "@/hooks/use-confirm";
import { usePagination } from "@/hooks/use-pagination";
import { deliveriesService } from "@/services/deliveries.service";
import type { DeliveryStaff } from "../types/delivery.types";
import { DeliveryStaffForm } from "./delivery-staff-form";

export function DeliveryStaffTable() {
  const queryClient = useQueryClient();
  const confirm = useConfirm();
  const [formOpen, setFormOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<DeliveryStaff | null>(null);
  const { page, limit, search, setPage, setLimit, setSearch, setTotal, params } = usePagination();

  const { data, isLoading } = useQuery({
    queryKey: ["deliveries", "staff", params],
    queryFn: () => deliveriesService.staff(params),
  });

  React.useEffect(() => {
    if (data?.meta?.total !== undefined) setTotal(data.meta.total);
  }, [data, setTotal]);

  const removeMutation = useMutation({
    mutationFn: (id: string) => deliveriesService.removeStaff(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["deliveries", "staff"] });
      toast.success("Staff member removed");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const columns = React.useMemo<ColumnDef<DeliveryStaff>[]>(
    () => [
      { accessorKey: "name", header: "Name" },
      { accessorKey: "phone", header: "Phone" },
      {
        accessorKey: "email",
        header: "Email",
        cell: ({ row }) => row.original.email ?? "—",
      },
      {
        accessorKey: "vehicleNumber",
        header: "Vehicle",
        cell: ({ row }) => row.original.vehicleNumber ?? "—",
      },
      {
        accessorKey: "isActive",
        header: "Status",
        cell: ({ row }) => <StatusBadge status={row.original.isActive ? "active" : "inactive"} />,
      },
      {
        id: "actions",
        header: "",
        cell: ({ row }) => (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="size-8">
                <MoreHorizontal className="size-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem
                onClick={() => {
                  setEditing(row.original);
                  setFormOpen(true);
                }}
              >
                <Pencil className="size-4" />
                Edit
              </DropdownMenuItem>
              <DropdownMenuItem
                className="text-destructive focus:text-destructive"
                onClick={async () => {
                  const ok = await confirm({
                    title: "Remove staff member?",
                    description: "This action cannot be undone.",
                    destructive: true,
                    confirmLabel: "Remove",
                  });
                  if (ok) removeMutation.mutate(row.original.id);
                }}
              >
                <Trash2 className="size-4" />
                Remove
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ),
      },
    ],
    [confirm, removeMutation],
  );

  return (
    <>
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
        searchPlaceholder="Search delivery staff..."
        toolbar={
          <Button
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            <Plus className="size-4" />
            Add staff
          </Button>
        }
      />
      <DeliveryStaffForm
        open={formOpen}
        onOpenChange={setFormOpen}
        staff={editing}
      />
    </>
  );
}