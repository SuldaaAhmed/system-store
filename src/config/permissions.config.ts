export const PERMISSIONS = {
  dashboardRead: "dashboard.read",

  usersRead: "users.read",
  usersCreate: "users.create",
  usersUpdate: "users.update",
  usersDelete: "users.delete",

  rolesRead: "roles.read",
  rolesCreate: "roles.create",
  rolesUpdate: "roles.update",
  rolesDelete: "roles.delete",
  rolesAssignPermissions: "roles.assign_permissions",

  categoriesRead: "categories.read",
  categoriesCreate: "categories.create",
  categoriesUpdate: "categories.update",
  categoriesDelete: "categories.delete",

  productsRead: "products.read",
  productsCreate: "products.create",
  productsUpdate: "products.update",
  productsDelete: "products.delete",

  salesRead: "sales.read",
  salesCreate: "sales.create",
  salesUpdate: "sales.update",

  customersRead: "customers.read",
  customersCreate: "customers.create",
  customersUpdate: "customers.update",
  customersDelete: "customers.delete",

  inventoryRead: "inventory.read",
  stockInRead: "stock_in.read",
  stockInCreate: "stock_in.create",
  stockOutRead: "stock_out.read",
  stockOutCreate: "stock_out.create",

  deliveriesRead: "deliveries.read",
  deliveriesManage: "deliveries.manage",

  reservationsRead: "reservations.read",
  reservationsCreate: "reservations.create",
  reservationsManage: "reservations.manage",

  adjustmentsRead: "adjustments.read",
  adjustmentsCreate: "adjustments.create",
  adjustmentsApprove: "adjustments.approve",

  damagedProductsRead: "damaged_products.read",
  damagedProductsCreate: "damaged_products.create",

  stockVerificationRead: "stock_verification.read",
  stockVerificationCreate: "stock_verification.create",
  stockVerificationReview: "stock_verification.review",
  stockVerificationApprove: "stock_verification.approve",

  notificationsRead: "notifications.read",
  notificationsManage: "notifications.manage",

  activityLogsRead: "activity_logs.read",
  reportsRead: "reports.read",
  reportsExport: "reports.export",

  settingsRead: "settings.read",
  settingsUpdate: "settings.update",
  pdfExport: "pdf.export",
} as const;

export type PermissionKey =
  (typeof PERMISSIONS)[keyof typeof PERMISSIONS];