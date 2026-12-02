"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/shared/status-badge";
import { ErrorState } from "@/components/shared/error-state";
import { PageLoader } from "@/components/shared/page-loader";
import { useConfirm } from "@/hooks/use-confirm";
import { formatCurrency, formatDate } from "@/lib/formatters";
import { useStockOut, useDeleteStockOut } from "../hooks/use-stock-out";

export function StockOutDetails({ id }: { id: string }) {
  const router = useRouter();
  const confirm = useConfirm();
  const { data: item, isLoading, isError, refetch } = useStockOut(id);
  const { mutate: deleteItem, isPending: isDeleting } = useDeleteStockOut();

  if (isLoading) return <PageLoader label="Loading stock-out..." />;
  if (isError || !item) {
    return <ErrorState onRetry={() => refetch()} />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button variant="ghost" size="sm" onClick={() => router.push("/stock-out")}>
          <ArrowLeft className="size-4" />
          Back to stock-out
        </Button>
        <div className="flex items-center gap-2">
          
          <Button
            variant="destructive" size="sm"
            loading={isDeleting}
            onClick={async () => {
              const ok = await confirm({
                title: "Delete Stock Out?",
                description: "This action cannot be undone.",
                destructive: true,
                confirmLabel: "Delete",
              });
              if (ok) {
                deleteItem(id, {
                  onSuccess: () => router.push("/stock-out"),
                });
              }
            }}
          >
            <Trash2 className="size-4" />
            Delete
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Stock Out details</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        <div className="space-y-1">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Type</p>
          <div className="text-sm">{item.type ?? "—"}</div>
        </div>
        <div className="space-y-1">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Product</p>
          <div className="text-sm">{item.productName ?? item.productId ?? "—"}</div>
        </div>
        <div className="space-y-1">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Quantity</p>
          <div className="text-sm">{item.quantity ?? "—"}</div>
        </div>
        <div className="space-y-1">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Unit Price</p>
          <div className="text-sm">{formatCurrency(item.unitPrice)}</div>
        </div>
        <div className="space-y-1">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Customer</p>
          <div className="text-sm">{item.customerName ?? item.customerId ?? "—"}</div>
        </div>
        <div className="space-y-1">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Notes</p>
          <div className="text-sm">{item.notes ?? "—"}</div>
        </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
