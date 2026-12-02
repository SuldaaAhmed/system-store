"use client";

import Link from "next/link";
import { AlertTriangle, ArrowRight } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/shared/empty-state";
import { formatNumber } from "@/lib/formatters";
import { useLowStockItems } from "../hooks/use-dashboard";

export function LowStockWidget() {
  const { data, isLoading } = useLowStockItems();
  const items = data ?? [];

  return (
    <Card className="h-full">
      <CardHeader className="flex flex-row items-center justify-between space-y-0">
        <CardTitle className="flex items-center gap-2">
          <AlertTriangle className="size-4 text-warning" />
          Low stock alerts
        </CardTitle>
        <Button variant="ghost" size="sm" asChild>
          <Link href="/inventory/low-stock">
            View all
            <ArrowRight className="size-4" />
          </Link>
        </Button>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 4 }).map((_, index) => (
              <Skeleton key={index} className="h-10 w-full" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <EmptyState
            title="Stock levels are healthy"
            description="No products are currently below their reorder level."
          />
        ) : (
          <ul className="divide-y">
            {items.slice(0, 5).map((item) => (
              <li key={item.productId} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{item.productName}</p>
                  <p className="text-xs text-muted-foreground">{item.sku}</p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-semibold text-warning">
                    {formatNumber(item.quantity)} {item.unit}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Reorder at {formatNumber(item.reorderLevel)}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}