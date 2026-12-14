
export type DashboardOverview = {
  products: number;
  categories: number;
  customers: number;
  users: number;
  totalStockQuantity: number;
  lowStock: number;
  outOfStock: number;
  stockInToday: number;
  stockOutToday: number;
  deliveries: {
    status: string;
    _count: {
      _all: number;
    };
  }[];
  recentMovements: unknown[];
};
