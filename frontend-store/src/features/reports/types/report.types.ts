import type { ListParams } from "@/types/api.types";

export type ReportType =
  | "inventory"
  | "stock-in"
  | "stock-out"
  | "deliveries"
  | "verification"
  | "adjustments"
  | "damaged-products"
  | "products"
  | "categories"
  | "customers"
  | "users"
  | "reservations"
  | "low-stock"
  | "out-of-stock"
  | "samples"
  | "transfers";

export interface ReportFilters extends ListParams {
  startDate?: string;
  endDate?: string;
  categoryId?: string;
  productId?: string;
  customerId?: string;
  userId?: string;
  status?: string;
  type?: string;
}

export interface ReportColumn {
  key: string;
  label: string;
  align?: "left" | "center" | "right";
  format?: "text" | "number" | "currency" | "date" | "datetime" | "status";
}

export interface ReportDefinition {
  type: ReportType;
  title: string;
  description: string;
  endpoint: string;
  columns: ReportColumn[];
}

export interface ReportSummaryCard {
  label: string;
  value: string | number;
  helper?: string;
}

export interface ReportOverview {
  reports: Array<{
    type: ReportType;
    title: string;
    description: string;
    href: string;
  }>;
  lastGeneratedAt?: string | null;
}