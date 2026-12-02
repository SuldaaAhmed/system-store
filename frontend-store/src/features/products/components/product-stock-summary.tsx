"use client";

import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/shared/status-badge";
import { formatNumber } from "@/lib/formatters";
import { productsService } from "@/services/products.service";

export function ProductStockSummary({ productId }: { productId: string }) {
  const { data, isLoading } = useQuery({
    queryKey: ["products", productId, "stock-summary"],
    queryFn: () => productsService.stockSummary(productId),
    enabled: Boolean(productId),
  });

  const stats = [
    { label: "On hand", value: data?.quantity },
    { label: "Reserved", value: data?.reservedQuantity },
    { label: "Available", value: data?.availableQuantity },
  ];

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0">
        <CardTitle>Stock summary</CardTitle>
        {data?.stockStatus ? <StatusBadge status={data.stockStatus} /> : null}
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <Skeleton className="h-20 w-full" />
        ) : (
          <div className="grid grid-cols-3 gap-4">
            {stats.map((stat) => (
              <div key={stat.label} className="space-y-1">
                <p className="text-xs text-muted-foreground">{stat.label}</p>
                <p className="text-xl font-semibold">{formatNumber(stat.value)}</p>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export { ProductStockSummary as StockSummary };