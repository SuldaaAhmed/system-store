export const appConfig = {
  name: process.env.NEXT_PUBLIC_APP_NAME?.trim() || "Store Management System",
  defaultPage: 1,
  defaultPageSize: 20,
  maximumPageSize: 100,
  defaultUnit: "Piece",
  defaultMinimumStock: 5,
  defaultPdfPageSize: "A4" as const,
  dateFormat: "dd/MM/yyyy",
  stock: {
    // The database setting allowNegativeStock defaults to false.
    // This application also rejects negative stock in stock services.
    allowNegativeStock: false,
  },
} as const;

export const paginationConfig = {
  defaultPage: appConfig.defaultPage,
  defaultLimit: appConfig.defaultPageSize,
  maximumLimit: appConfig.maximumPageSize,
} as const;