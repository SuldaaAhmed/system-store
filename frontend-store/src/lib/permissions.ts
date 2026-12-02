export const PERMISSIONS = {
  DASHBOARD_VIEW: "dashboard.view",

  CATEGORIES_VIEW: "categories.view",
  CATEGORIES_CREATE: "categories.create",
  CATEGORIES_UPDATE: "categories.update",
  CATEGORIES_DELETE: "categories.delete",

  PRODUCTS_VIEW: "products.view",
  PRODUCTS_CREATE: "products.create",
  PRODUCTS_UPDATE: "products.update",
  PRODUCTS_DELETE: "products.delete",
  PRODUCTS_HISTORY: "products.history",

  CUSTOMERS_VIEW: "customers.view",
  CUSTOMERS_CREATE: "customers.create",
  CUSTOMERS_UPDATE: "customers.update",
  CUSTOMERS_DELETE: "customers.delete",

  USERS_VIEW: "users.view",
  USERS_CREATE: "users.create",
  USERS_UPDATE: "users.update",
  USERS_DELETE: "users.delete",

  ROLES_VIEW: "roles.view",
  ROLES_CREATE: "roles.create",
  ROLES_UPDATE: "roles.update",
  ROLES_DELETE: "roles.delete",
  ROLES_ASSIGN_PERMISSIONS: "roles.assign_permissions",

  PERMISSIONS_VIEW: "permissions.view",

  INVENTORY_VIEW: "inventory.view",
  INVENTORY_HISTORY: "inventory.history",

  STOCK_IN_VIEW: "stock_in.view",
  STOCK_IN_CREATE: "stock_in.create",
  STOCK_IN_UPDATE: "stock_in.update",
  STOCK_IN_DELETE: "stock_in.delete",

  STOCK_OUT_VIEW: "stock_out.view",
  STOCK_OUT_CREATE: "stock_out.create",
  STOCK_OUT_UPDATE: "stock_out.update",
  STOCK_OUT_DELETE: "stock_out.delete",

  DELIVERIES_VIEW: "deliveries.view",
  DELIVERIES_CREATE: "deliveries.create",
  DELIVERIES_UPDATE: "deliveries.update",
  DELIVERIES_DELETE: "deliveries.delete",
  DELIVERY_STAFF_MANAGE: "delivery_staff.manage",

  VERIFICATION_VIEW: "verification.view",
  VERIFICATION_CREATE: "verification.create",
  VERIFICATION_UPDATE: "verification.update",
  VERIFICATION_DELETE: "verification.delete",
  VERIFICATION_REVIEW: "verification.review",
  VERIFICATION_APPROVE: "verification.approve",

  RESERVATIONS_VIEW: "reservations.view",
  RESERVATIONS_CREATE: "reservations.create",
  RESERVATIONS_UPDATE: "reservations.update",
  RESERVATIONS_CANCEL: "reservations.cancel",
  RESERVATIONS_COMPLETE: "reservations.complete",
  RESERVATIONS_DELETE: "reservations.delete",

  ADJUSTMENTS_VIEW: "adjustments.view",
  ADJUSTMENTS_CREATE: "adjustments.create",
  ADJUSTMENTS_UPDATE: "adjustments.update",
  ADJUSTMENTS_DELETE: "adjustments.delete",
  ADJUSTMENTS_APPROVE: "adjustments.approve",

  DAMAGED_PRODUCTS_VIEW: "damaged_products.view",
  DAMAGED_PRODUCTS_CREATE: "damaged_products.create",
  DAMAGED_PRODUCTS_UPDATE: "damaged_products.update",
  DAMAGED_PRODUCTS_DELETE: "damaged_products.delete",

  REPORTS_VIEW: "reports.view",
  ACTIVITY_LOGS_VIEW: "activity_logs.view",
  NOTIFICATIONS_VIEW: "notifications.view",

  SETTINGS_VIEW: "settings.view",
  SETTINGS_UPDATE: "settings.update",
} as const;

export type Permission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

export function hasPermission(
  granted: readonly string[] | undefined | null,
  required?: string | string[] | null,
): boolean {
  if (!required) return true;
  if (!granted || granted.length === 0) return false;
  const requiredList = Array.isArray(required) ? required : [required];
  return requiredList.every((permission) => granted.includes(permission));
}

export function hasAnyPermission(
  granted: readonly string[] | undefined | null,
  required?: string | string[] | null,
): boolean {
  if (!required) return true;
  if (!granted || granted.length === 0) return false;
  const requiredList = Array.isArray(required) ? required : [required];
  return requiredList.some((permission) => granted.includes(permission));
}