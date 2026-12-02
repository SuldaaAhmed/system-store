"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { formatCurrency, formatNumber } from "@/lib/formatters";
import { useInventorySummary } from "../hooks/use-dashboard";

export function InventorySummary() {
  const { data, isLoading } = useInventorySummary();

  const total = data?.totalQuantity ?? 0;
  const segments = [
    {
      label: "In stock",
      value: data?.inStock ?? 0,
      className: "bg-success",
    },
    {
      label: "Low stock",
      value: data?.lowStock ?? 0,
      className: "bg-warning",
    },
    {
      label: "Out of stock",
      value: data?.outOfStock ?? 0,
      className: "bg-destructive",
    },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle>Inventory summary</CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
        {isLoading ? (
          <Skeleton className="h-24 w-full" />
        ) : (
          <>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-xs text-muted-foreground">Total units</p>
                <p className="text-2xl font-semibold">{formatNumber(total)}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Inventory value</p>
                <p className="text-2xl font-semibold">{formatCurrency(data?.totalValue)}</p>
              </div>
            </div>
            <div className="space-y-3">
              <div className="flex h-2.5 overflow-hidden rounded-full bg-muted">
                {segments.map((segment) => {
                  const percentage = total > 0 ? (segment.value / total) * 100 : 0;
                  return (
                    <div
                      key={segment.label}
                      className={segment.className}
                      style={{ width: `${percentage}%` }}
                    />
                  );
                })}
              </div>
              <div className="grid grid-cols-3 gap-2 text-xs">
                {segments.map((segment) => (
                  <div key={segment.label} className="space-y-1">
                    <div className="flex items-center gap-1.5">
                      <span className={`size-2 rounded-full ${segment.className}`} />
                      <span className="text-muted-foreground">{segment.label}</span>
                    </div>
                    <p className="font-medium">{formatNumber(segment.value)}</p>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}