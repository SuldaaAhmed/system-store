import { del, getList, getOne, patchOne, postOne } from "@/lib/api-client";
import { API_ENDPOINTS } from "@/lib/api-endpoints";
import type { ListParams } from "@/types/api.types";
import type {
  Notification,
  UnreadCount,
} from "@/features/notifications/types/notification.types";

export const notificationsService = {
  list: (params?: ListParams) =>
    getList<Notification>(API_ENDPOINTS.notifications.list, params),

  get: (id: string) => getOne<Notification>(API_ENDPOINTS.notifications.detail(id)),

  markAsRead: (id: string) =>
    patchOne<Notification>(API_ENDPOINTS.notifications.detail(id), { isRead: true }),

  markAllAsRead: () => postOne<{ message: string }>(API_ENDPOINTS.notifications.markAllRead),

  unreadCount: () => getOne<UnreadCount>(API_ENDPOINTS.notifications.unreadCount),

  remove: (id: string) => del(API_ENDPOINTS.notifications.detail(id)),
};