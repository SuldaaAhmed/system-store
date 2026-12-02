"use client";

import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/shared/status-badge";
import { ErrorState } from "@/components/shared/error-state";
import { PageLoader } from "@/components/shared/page-loader";
import { formatDateTime, formatNumber } from "@/lib/formatters";
import { useInventoryItem } from "../hooks/use-inventory";

export function InventoryDetails({ productId }: { productId: string }) {
  const router = useRouter();
  const { data: item, isLoading, isError, refetch } = useInventoryItem(productId);

  if (isLoading) return <PageLoader label="Loading inventory..." />;
  if (isError || !item) return <ErrorState onRetry={() => refetch()} />;

  const stats = [
    { label: "On hand", value: `${formatNumber(item.quantity)} ${item.unit}` },
    { label: "Reserved", value: formatNumber(item.reservedQuantity) },
    { label: "Available", value: `${formatNumber(item.availableQuantity)} ${item.unit}` },
    { label: "Reorder level", value: formatNumber(item.reorderLevel) },
    { label: "Category", value: item.categoryName ?? "—" },
    { label: "Last restocked", value: formatDateTime(item.lastRestockedAt) },
  ];

  return (
    <div className="space-y-6">
      <Button variant="ghost" size="sm" onClick={() => router.push("/inventory")}>
        <ArrowLeft className="size-4" />
        Back to inventory
      </Button>

      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-4">
          <div className="space-y-1">
            <CardTitle>{item.productName}</CardTitle>
            <p className="text-sm text-muted-foreground">SKU: {item.sku}</p>
          </div>
          <StatusBadge status={item.status} />
        </CardHeader>
        <CardContent>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {stats.map((stat) => (
              <div key={stat.label} className="space-y-1">
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  {stat.label}
                </p>
                <p className="text-sm font-medium">{stat.value}</p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}