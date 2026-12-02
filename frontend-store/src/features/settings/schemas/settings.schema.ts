import { z } from "zod";

export const storeSettingsSchema = z.object({
  storeName: z.string().min(1, "Store name is required"),
  email: z.string().email("Enter a valid email").optional().or(z.literal("")),
  phone: z.string().optional(),
  address: z.string().optional(),
  logoUrl: z.string().optional(),
  currency: z.string().min(1, "Currency is required"),
  timezone: z.string().min(1, "Timezone is required"),
  taxRate: z.coerce.number().min(0).max(100),
  receiptFooter: z.string().optional(),
});

export const inventorySettingsSchema = z.object({
  lowStockThreshold: z.coerce.number().min(0),
  enableLowStockAlerts: z.boolean(),
  enableOutOfStockAlerts: z.boolean(),
  autoGenerateSku: z.boolean(),
  skuPrefix: z.string().min(1),
  defaultUnit: z.string().min(1),
  allowNegativeStock: z.boolean(),
});

export const notificationSettingsSchema = z.object({
  emailNotifications: z.boolean(),
  pushNotifications: z.boolean(),
  lowStockAlerts: z.boolean(),
  outOfStockAlerts: z.boolean(),
  deliveryUpdates: z.boolean(),
  reservationUpdates: z.boolean(),
  verificationUpdates: z.boolean(),
  dailySummary: z.boolean(),
});

export const pdfSettingsSchema = z.object({
  headerText: z.string(),
  footerText: z.string(),
  showLogo: z.boolean(),
  paperSize: z.enum(["a4", "letter"]),
  orientation: z.enum(["portrait", "landscape"]),
});

export const profileSettingsSchema = z.object({
  name: z.string().min(1, "Name is required"),
  email: z.string().email("Enter a valid email"),
  phone: z.string().optional(),
  avatar: z.string().optional(),
});

export type StoreSettingsFormValues = z.infer<typeof storeSettingsSchema>;
export type InventorySettingsFormValues = z.infer<typeof inventorySettingsSchema>;
export type NotificationSettingsFormValues = z.infer<typeof notificationSettingsSchema>;
export type PdfSettingsFormValues = z.infer<typeof pdfSettingsSchema>;
export type ProfileSettingsFormValues = z.infer<typeof profileSettingsSchema>;