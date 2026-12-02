"use client";

import {
  AlertTriangle,
  Boxes,
  Package,
  ShoppingCart,
  Tags,
  Truck,
  Users,
  Wallet,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { formatCurrency, formatNumber } from "@/lib/formatters";
import { useDashboardOverview } from "../hooks/use-dashboard";

export function SummaryCards() {
  const { data, isLoading } = useDashboardOverview();

  const cards = [
    {
      title: "Total Products",
      value: formatNumber(data?.totalProducts),
      icon: Package,
      helper: `${formatNumber(data?.totalCategories)} categories`,
    },
    {
      title: "Stock Value",
      value: formatCurrency(data?.totalStockValue),
      icon: Wallet,
      helper: "Current inventory value",
    },
    {
      title: "Customers",
      value: formatNumber(data?.totalCustomers),
      icon: Users,
      helper: "Registered customers",
    },
    {
      title: "Low Stock",
      value: formatNumber(data?.lowStockCount),
      icon: AlertTriangle,
      helper: `${formatNumber(data?.outOfStockCount)} out of stock`,
    },
    {
      title: "Pending Deliveries",
      value: formatNumber(data?.pendingDeliveries),
      icon: Truck,
      helper: "Awaiting dispatch",
    },
    {
      title: "Reservations",
      value: formatNumber(data?.pendingReservations),
      icon: ShoppingCart,
      helper: "Pending reservations",
    },
    {
      title: "Stock In Today",
      value: formatNumber(data?.todayStockIn),
      icon: Boxes,
      helper: "Units received",
    },
    {
      title: "Stock Out Today",
      value: formatNumber(data?.todayStockOut),
      icon: Tags,
      helper: "Units issued",
    },
  ];

  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map((card) => (
        <Card key={card.title}>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              {card.title}
            </CardTitle>
            <card.icon className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-8 w-24" />
            ) : (
              <div className="text-2xl font-bold">{card.value}</div>
            )}
            <p className="mt-1 text-xs text-muted-foreground">{card.helper}</p>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}