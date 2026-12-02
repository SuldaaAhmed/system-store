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
import { useProduct, useDeleteProduct } from "../hooks/use-products";

export function ProductDetails({ id }: { id: string }) {
  const router = useRouter();
  const confirm = useConfirm();
  const { data: item, isLoading, isError, refetch } = useProduct(id);
  const { mutate: deleteItem, isPending: isDeleting } = useDeleteProduct();

  if (isLoading) return <PageLoader label="Loading products..." />;
  if (isError || !item) {
    return <ErrorState onRetry={() => refetch()} />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button variant="ghost" size="sm" onClick={() => router.push("/products")}>
          <ArrowLeft className="size-4" />
          Back to products
        </Button>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" asChild>
            <Link href={`/products/$${id}/edit`}>
              <Pencil className="size-4" />
              Edit
            </Link>
          </Button>
          <Button
            variant="destructive" size="sm"
            loading={isDeleting}
            onClick={async () => {
              const ok = await confirm({
                title: "Delete Product?",
                description: "This action cannot be undone.",
                destructive: true,
                confirmLabel: "Delete",
              });
              if (ok) {
                deleteItem(id, {
                  onSuccess: () => router.push("/products"),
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
          <CardTitle>Product details</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        <div className="space-y-1">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Name</p>
          <div className="text-sm">{item.name ?? "—"}</div>
        </div>
        <div className="space-y-1">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">SKU</p>
          <div className="text-sm">{item.sku ?? "—"}</div>
        </div>
        <div className="space-y-1">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Barcode</p>
          <div className="text-sm">{item.barcode ?? "—"}</div>
        </div>
        <div className="space-y-1">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Category</p>
          <div className="text-sm">{item.categoryName ?? item.categoryId ?? "—"}</div>
        </div>
        <div className="space-y-1">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Description</p>
          <div className="text-sm">{item.description ?? "—"}</div>
        </div>
        <div className="space-y-1">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Unit</p>
          <div className="text-sm">{item.unit ?? "—"}</div>
        </div>
        <div className="space-y-1">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Cost Price</p>
          <div className="text-sm">{formatCurrency(item.costPrice)}</div>
        </div>
        <div className="space-y-1">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Selling Price</p>
          <div className="text-sm">{formatCurrency(item.sellingPrice)}</div>
        </div>
        <div className="space-y-1">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Quantity</p>
          <div className="text-sm">{item.quantity ?? "—"}</div>
        </div>
        <div className="space-y-1">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Reorder Level</p>
          <div className="text-sm">{item.reorderLevel ?? "—"}</div>
        </div>
        <div className="space-y-1">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Status</p>
          <div className="text-sm"><StatusBadge status={item.status} /></div>
        </div>
        <div className="space-y-1">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Expiry Date</p>
          <div className="text-sm">{formatDate(item.expiryDate)}</div>
        </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
