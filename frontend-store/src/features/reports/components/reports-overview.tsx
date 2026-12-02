"use client";

import Link from "next/link";
import {
  ArrowLeftRight,
  BarChart3,
  Boxes,
  FileWarning,
  Package,
  PackageMinus,
  PackagePlus,
  ShoppingCart,
  Tags,
  Truck,
  BadgeCheck,
  Users,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { REPORT_DEFINITIONS } from "../report-definitions";
import type { ReportType } from "../types/report.types";

const ICONS: Record<ReportType, typeof BarChart3> = {
  inventory: Boxes,
  "stock-in": PackagePlus,
  "stock-out": PackageMinus,
  deliveries: Truck,
  verification: BadgeCheck,
  adjustments: ArrowLeftRight,
  "damaged-products": FileWarning,
  products: Package,
  categories: Tags,
  customers: Users,
  users: Users,
  reservations: ShoppingCart,
  "low-stock": BarChart3,
  "out-of-stock": BarChart3,
  samples: Package,
  transfers: ArrowLeftRight,
};

const REPORT_ORDER: ReportType[] = [
  "inventory",
  "stock-in",
  "stock-out",
  "deliveries",
  "verification",
  "adjustments",
  "damaged-products",
  "products",
  "categories",
  "customers",
  "reservations",
  "low-stock",
  "out-of-stock",
  "samples",
  "transfers",
  "users",
];

export function ReportsOverview() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {REPORT_ORDER.map((type) => {
        const definition = REPORT_DEFINITIONS[type];
        const Icon = ICONS[type] ?? BarChart3;
        return (
          <Link key={type} href={`/reports/${type}`} className="group">
            <Card className="h-full transition-colors group-hover:border-primary/50">
              <CardHeader className="flex flex-row items-start gap-3 space-y-0">
                <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted">
                  <Icon className="size-5" />
                </div>
                <div className="space-y-1">
                  <CardTitle className="text-base">{definition.title}</CardTitle>
                  <CardDescription>{definition.description}</CardDescription>
                </div>
              </CardHeader>
              <CardContent>
                <span className="text-sm font-medium text-primary group-hover:underline">
                  View report →
                </span>
              </CardContent>
            </Card>
          </Link>
        );
      })}
    </div>
  );
}