import { get, getOne } from "@/lib/api-client";
import { API_ENDPOINTS } from "@/lib/api-endpoints";
import type { ApiResponse, ListParams } from "@/types/api.types";
import type {
  DashboardCharts,
  DashboardSummary,
  InventorySummary,
  LowStockItem,
  RecentActivity,
  StockMovementPoint,
} from "@/features/dashboard/types/dashboard.types";

export const dashboardService = {
  overview: () => getOne<DashboardSummary>(API_ENDPOINTS.dashboard.overview),

  charts: () => getOne<DashboardCharts>(API_ENDPOINTS.dashboard.charts),

  stockOverview: () => getOne<InventorySummary>(API_ENDPOINTS.dashboard.stockOverview),

  stockMovements: (params?: ListParams) =>
    get<ApiResponse<StockMovementPoint[]>>(API_ENDPOINTS.dashboard.stockMovements, {
      params,
    }).then((response) => response.data),

  lowStock: () =>
    get<ApiResponse<LowStockItem[]>>(API_ENDPOINTS.inventory.lowStock).then(
      (response) => response.data,
    ),

  recentActivities: () =>
    get<ApiResponse<RecentActivity[]>>(API_ENDPOINTS.activityLogs.list, {
      params: { limit: 8, sortBy: "createdAt", sortOrder: "desc" },
    }).then((response) => response.data),
};