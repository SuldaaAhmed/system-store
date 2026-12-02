export const APP_NAME = process.env.NEXT_PUBLIC_APP_NAME ?? "System Store";
export const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? "/api/v1";
export const DEFAULT_CURRENCY = process.env.NEXT_PUBLIC_CURRENCY ?? "USD";

export const DEFAULT_PAGE = 1;
export const DEFAULT_PAGE_SIZE = 10;
export const PAGE_SIZE_OPTIONS = [10, 20, 50, 100];

export const DATE_FORMAT = "yyyy-MM-dd";
export const DATETIME_FORMAT = "yyyy-MM-dd HH:mm";

export const ACCESS_TOKEN_COOKIE = "ss_access_token";
export const REFRESH_TOKEN_COOKIE = "ss_refresh_token";
export const USER_STORAGE_KEY = "ss_user";

export const PRODUCT_STATUSES = [
  { label: "Active", value: "active" },
  { label: "Inactive", value: "inactive" },
  { label: "Discontinued", value: "discontinued" },
] as const;

export const STOCK_STATUSES = [
  { label: "In Stock", value: "in_stock" },
  { label: "Low Stock", value: "low_stock" },
  { label: "Out of Stock", value: "out_of_stock" },
] as const;

export const DELIVERY_STATUSES = [
  { label: "Pending", value: "pending" },
  { label: "Assigned", value: "assigned" },
  { label: "In Transit", value: "in_transit" },
  { label: "Delivered", value: "delivered" },
  { label: "Failed", value: "failed" },
  { label: "Cancelled", value: "cancelled" },
] as const;

export const RESERVATION_STATUSES = [
  { label: "Pending", value: "pending" },
  { label: "Confirmed", value: "confirmed" },
  { label: "Completed", value: "completed" },
  { label: "Cancelled", value: "cancelled" },
  { label: "Expired", value: "expired" },
] as const;

export const ADJUSTMENT_STATUSES = [
  { label: "Pending", value: "pending" },
  { label: "Approved", value: "approved" },
  { label: "Rejected", value: "rejected" },
] as const;

export const VERIFICATION_STATUSES = [
  { label: "Pending", value: "pending" },
  { label: "In Review", value: "in_review" },
  { label: "Approved", value: "approved" },
  { label: "Rejected", value: "rejected" },
] as const;

export const USER_STATUSES = [
  { label: "Active", value: "active" },
  { label: "Inactive", value: "inactive" },
  { label: "Suspended", value: "suspended" },
] as const;

export const STOCK_IN_TYPES = [
  { label: "New Stock", value: "new_stock" },
  { label: "Customer Return", value: "customer_return" },
  { label: "Transfer In", value: "transfer_in" },
] as const;

export const STOCK_OUT_TYPES = [
  { label: "Customer", value: "customer" },
  { label: "Cash Customer", value: "cash_customer" },
  { label: "Sample", value: "sample" },
  { label: "Transfer Out", value: "transfer_out" },
] as const;

export const REPORT_TYPES = [
  { label: "Inventory", value: "inventory", href: "/reports/inventory" },
  { label: "Stock In", value: "stock-in", href: "/reports/stock-in" },
  { label: "Stock Out", value: "stock-out", href: "/reports/stock-out" },
  { label: "Deliveries", value: "deliveries", href: "/reports/deliveries" },
  { label: "Verification", value: "verification", href: "/reports/verification" },
  { label: "Adjustments", value: "adjustments", href: "/reports/adjustments" },
  { label: "Damaged Products", value: "damaged-products", href: "/reports/damaged-products" },
] as const;
export const CUSTOMER_TYPES = [
  { label: "Individual", value: "individual" },
  { label: "Business", value: "business" },
] as const;

export const ADJUSTMENT_TYPES = [
  { label: "Increase", value: "increase" },
  { label: "Decrease", value: "decrease" },
] as const;

export const DAMAGED_STATUSES = [
  { label: "Pending", value: "pending" },
  { label: "Approved", value: "approved" },
  { label: "Rejected", value: "rejected" },
] as const;
