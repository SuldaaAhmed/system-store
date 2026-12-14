import { notificationRepository } from "./notification.repository";
import { validateCreate, validateUpdate } from "./notification.validation";
import { prisma } from "@/lib/prisma";

export const notificationService = {
  list: (query: any = {}) => notificationRepository.list(query),
  get: (id: string) => notificationRepository.get(id),

  markRead: async (userId: string, id: string) => {
    const result = await prisma.notification.updateMany({
      where: { id, userId },
      data: { isRead: true, readAt: new Date() },
    });
    if (!result.count) throw new Error("Notification not found.");
    return prisma.notification.findUnique({ where: { id } });
  },
  markAllRead: async (userId: string) =>
    prisma.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true, readAt: new Date() },
    }),
  unreadCount: async (userId: string) =>
    prisma.notification.count({ where: { userId, isRead: false } }),
  create: async () => {
    throw new Error("Create notifications through notification service events.");
  },
  update: async () => {
    throw new Error("Only read state can be changed.");
  },
  remove: async () => {
    throw new Error("Notifications are retained for audit; use read state instead.");
  },
};
