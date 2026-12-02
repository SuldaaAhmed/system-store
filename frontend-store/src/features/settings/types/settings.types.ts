export interface StoreSettings {
  storeName: string;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  logoUrl?: string | null;
  currency: string;
  timezone: string;
  taxRate: number;
  receiptFooter?: string | null;
}

export interface InventorySettings {
  lowStockThreshold: number;
  enableLowStockAlerts: boolean;
  enableOutOfStockAlerts: boolean;
  autoGenerateSku: boolean;
  skuPrefix: string;
  defaultUnit: string;
  allowNegativeStock: boolean;
}

export interface NotificationSettings {
  emailNotifications: boolean;
  pushNotifications: boolean;
  lowStockAlerts: boolean;
  outOfStockAlerts: boolean;
  deliveryUpdates: boolean;
  reservationUpdates: boolean;
  verificationUpdates: boolean;
  dailySummary: boolean;
}

export interface PdfSettings {
  headerText: string;
  footerText: string;
  showLogo: boolean;
  paperSize: "a4" | "letter";
  orientation: "portrait" | "landscape";
}

export interface ProfileSettings {
  name: string;
  email: string;
  phone?: string | null;
  avatar?: string | null;
}

export interface SettingsBundle {
  store: StoreSettings;
  inventory: InventorySettings;
  notifications: NotificationSettings;
  pdf: PdfSettings;
}