import { getList, getOne } from "@/lib/api-client";
import { API_ENDPOINTS } from "@/lib/api-endpoints";
import type { ListParams, PaginatedResponse } from "@/types/api.types";
import type {
  ReportFilters,
  ReportOverview,
} from "@/features/reports/types/report.types";

type ReportRow = Record<string, unknown>;

const reportEndpoints = {
  inventory: API_ENDPOINTS.reports.inventory,
  "stock-in": API_ENDPOINTS.reports.stockIn,
  "stock-out": API_ENDPOINTS.reports.stockOut,
  deliveries: API_ENDPOINTS.reports.deliveries,
  verification: API_ENDPOINTS.reports.verifications,
  adjustments: API_ENDPOINTS.reports.adjustments,
  "damaged-products": API_ENDPOINTS.reports.damagedProducts,
  products: API_ENDPOINTS.reports.products,
  categories: API_ENDPOINTS.reports.categories,
  customers: API_ENDPOINTS.reports.customers,
  users: API_ENDPOINTS.reports.users,
  reservations: API_ENDPOINTS.reports.reservations,
  "low-stock": API_ENDPOINTS.reports.lowStock,
  "out-of-stock": API_ENDPOINTS.reports.outOfStock,
  samples: API_ENDPOINTS.reports.samples,
  transfers: API_ENDPOINTS.reports.transfers,
} as const;

export type ReportKey = keyof typeof reportEndpoints;

export const reportsService = {
  overview: () => getOne<ReportOverview>(API_ENDPOINTS.reports.overview),

  get: (type: ReportKey, params?: ReportFilters): Promise<PaginatedResponse<ReportRow>> =>
    getList<ReportRow>(reportEndpoints[type], params as ListParams),

  inventory: (params?: ReportFilters) => reportsService.get("inventory", params),
  stockIn: (params?: ReportFilters) => reportsService.get("stock-in", params),
  stockOut: (params?: ReportFilters) => reportsService.get("stock-out", params),
  deliveries: (params?: ReportFilters) => reportsService.get("deliveries", params),
  verifications: (params?: ReportFilters) => reportsService.get("verification", params),
  adjustments: (params?: ReportFilters) => reportsService.get("adjustments", params),
  damagedProducts: (params?: ReportFilters) =>
    reportsService.get("damaged-products", params),
};