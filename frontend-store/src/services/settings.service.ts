import { getOne, putOne } from "@/lib/api-client";
import { API_ENDPOINTS } from "@/lib/api-endpoints";
import type {
  InventorySettings,
  NotificationSettings,
  PdfSettings,
  ProfileSettings,
  SettingsBundle,
  StoreSettings,
} from "@/features/settings/types/settings.types";

export const settingsService = {
  getAll: () => getOne<SettingsBundle>(API_ENDPOINTS.settings.root),

  getStore: () => getOne<StoreSettings>(API_ENDPOINTS.settings.store),

  updateStore: (payload: StoreSettings) =>
    putOne<StoreSettings, StoreSettings>(API_ENDPOINTS.settings.store, payload),

  getInventory: () => getOne<InventorySettings>(API_ENDPOINTS.settings.inventory),

  updateInventory: (payload: InventorySettings) =>
    putOne<InventorySettings, InventorySettings>(API_ENDPOINTS.settings.inventory, payload),

  getNotifications: () =>
    getOne<NotificationSettings>(API_ENDPOINTS.settings.notifications),

  updateNotifications: (payload: NotificationSettings) =>
    putOne<NotificationSettings, NotificationSettings>(
      API_ENDPOINTS.settings.notifications,
      payload,
    ),

  getPdf: () => getOne<PdfSettings>(API_ENDPOINTS.settings.pdf),

  updatePdf: (payload: PdfSettings) =>
    putOne<PdfSettings, PdfSettings>(API_ENDPOINTS.settings.pdf, payload),

  updateProfile: (payload: ProfileSettings) =>
    putOne<ProfileSettings, ProfileSettings>(API_ENDPOINTS.auth.me, payload),
};