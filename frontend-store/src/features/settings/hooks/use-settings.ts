"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { settingsService } from "@/services/settings.service";
import type {
  InventorySettings,
  NotificationSettings,
  PdfSettings,
  ProfileSettings,
  StoreSettings,
} from "../types/settings.types";

export const settingsKeys = {
  all: ["settings"] as const,
  bundle: () => [...settingsKeys.all, "bundle"] as const,
  store: () => [...settingsKeys.all, "store"] as const,
  inventory: () => [...settingsKeys.all, "inventory"] as const,
  notifications: () => [...settingsKeys.all, "notifications"] as const,
  pdf: () => [...settingsKeys.all, "pdf"] as const,
};

export function useSettings() {
  return useQuery({
    queryKey: settingsKeys.bundle(),
    queryFn: () => settingsService.getAll(),
  });
}

export function useStoreSettings() {
  return useQuery({
    queryKey: settingsKeys.store(),
    queryFn: () => settingsService.getStore(),
  });
}

export function useInventorySettings() {
  return useQuery({
    queryKey: settingsKeys.inventory(),
    queryFn: () => settingsService.getInventory(),
  });
}

export function useNotificationSettings() {
  return useQuery({
    queryKey: settingsKeys.notifications(),
    queryFn: () => settingsService.getNotifications(),
  });
}

export function usePdfSettings() {
  return useQuery({
    queryKey: settingsKeys.pdf(),
    queryFn: () => settingsService.getPdf(),
  });
}

function useSettingsMutation<TInput>(
  mutationFn: (input: TInput) => Promise<unknown>,
  message: string,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: settingsKeys.all });
      toast.success(message);
    },
    onError: (error: Error) => toast.error(error.message),
  });
}

export function useUpdateStoreSettings() {
  return useSettingsMutation<StoreSettings>(
    (payload) => settingsService.updateStore(payload),
    "Store settings saved",
  );
}

export function useUpdateInventorySettings() {
  return useSettingsMutation<InventorySettings>(
    (payload) => settingsService.updateInventory(payload),
    "Inventory settings saved",
  );
}

export function useUpdateNotificationSettings() {
  return useSettingsMutation<NotificationSettings>(
    (payload) => settingsService.updateNotifications(payload),
    "Notification settings saved",
  );
}

export function useUpdatePdfSettings() {
  return useSettingsMutation<PdfSettings>(
    (payload) => settingsService.updatePdf(payload),
    "PDF settings saved",
  );
}

export function useUpdateProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: ProfileSettings) => settingsService.updateProfile(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: settingsKeys.all });
      toast.success("Profile updated");
    },
    onError: (error: Error) => toast.error(error.message),
  });
}