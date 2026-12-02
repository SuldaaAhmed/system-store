export interface DashboardSummary {
  totalProducts: number;
  totalCategories: number;
  totalCustomers: number;
  totalStockValue: number;
  lowStockCount: number;
  outOfStockCount: number;
  pendingDeliveries: number;
  pendingReservations: number;
  todayStockIn: number;
  todayStockOut: number;
}

export interface InventorySummary {
  totalQuantity: number;
  totalValue: number;
  inStock: number;
  lowStock: number;
  outOfStock: number;
}

export interface StockMovementPoint {
  date: string;
  stockIn: number;
  stockOut: number;
}

export interface CategoryStockPoint {
  category: string;
  quantity: number;
  value: number;
}

export interface DashboardCharts {
  stockMovements: StockMovementPoint[];
  stockByCategory: CategoryStockPoint[];
}

export interface LowStockItem {
  productId: string;
  productName: string;
  sku: string;
  quantity: number;
  reorderLevel: number;
  unit: string;
}

export interface RecentActivity {
  id: string;
  action: string;
  module: string;
  description: string;
  userName?: string | null;
  createdAt: string;
}