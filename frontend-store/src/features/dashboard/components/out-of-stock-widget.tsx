"use client";

import Link from "next/link";
import { ArrowRight, PackageX } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/shared/empty-state";
import { formatNumber } from "@/lib/formatters";
import { useOutOfStock } from "@/features/inventory/hooks/use-inventory";

export function OutOfStockWidget() {
  const { data, isLoading } = useOutOfStock({ limit: 5 });
  const items = data?.data ?? [];

  return (
    <Card className="h-full">
      <CardHeader className="flex flex-row items-center justify-between space-y-0">
        <CardTitle className="flex items-center gap-2">
          <PackageX className="size-4 text-destructive" />
          Out of stock
        </CardTitle>
        <Button variant="ghost" size="sm" asChild>
          <Link href="/inventory/out-of-stock">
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
            title="Everything is stocked"
            description="No products are currently out of stock."
          />
        ) : (
          <ul className="divide-y">
            {items.map((item) => (
              <li key={item.id} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{item.productName}</p>
                  <p className="text-xs text-muted-foreground">{item.sku}</p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-semibold text-destructive">
                    {formatNumber(item.availableQuantity)} {item.unit}
                  </p>
                  <p className="text-xs text-muted-foreground">available</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}