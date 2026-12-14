import { notificationService } from "./notification.service";
import type { NotificationListQuery } from "./notification.types";

export const notificationController = {
  list: (query: NotificationListQuery = {}) => notificationService.list(query),
  get: (id: string) => notificationService.get(id),
  create: (input: unknown, actorId?: string) => ( notificationService as any).create(input, actorId),
  update: (id: string, input: unknown) => ( notificationService as any).update(id, input),
  remove: (id: string) => ( notificationService as any).remove(id),
};
