import {
  NotificationType,
  Prisma,
  RecordStatus,
  ReferenceType,
} from "@prisma/client";

import { prisma } from "@/lib/prisma";

type DbClient = Prisma.TransactionClient | typeof prisma;

type NotificationPreferenceField =
  | "lowStock"
  | "outOfStock"
  | "stockIn"
  | "stockOut"
  | "delivery"
  | "adjustment"
  | "damagedProduct"
  | "newProduct"
  | "transferReceived"
  | "stockVerification";

const preferenceByType: Record<
  NotificationType,
  NotificationPreferenceField
> = {
  LOW_STOCK: "lowStock",
  OUT_OF_STOCK: "outOfStock",
  STOCK_IN: "stockIn",
  STOCK_OUT: "stockOut",
  DELIVERY: "delivery",
  ADJUSTMENT: "adjustment",
  DAMAGED_PRODUCT: "damagedProduct",
  NEW_PRODUCT: "newProduct",
  TRANSFER_RECEIVED: "transferReceived",
  STOCK_VERIFICATION: "stockVerification",
};

export type CreateNotificationInput = {
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  referenceType?: ReferenceType | null;
  referenceId?: string | null;
};

export async function createNotification(
  input: CreateNotificationInput,
  tx: DbClient = prisma,
) {
  const title = input.title.trim();
  const message = input.message.trim();

  if (!title) {
    throw new Error("Notification title is required.");
  }

  if (!message) {
    throw new Error("Notification message is required.");
  }

  const preferenceField = preferenceByType[input.type];

  const user = await tx.user.findFirst({
    where: {
      id: input.userId,
      status: RecordStatus.ACTIVE,
    },
    select: {
      id: true,
      notificationPreferences: {
        select: {
          [preferenceField]: true,
        },
      },
    },
  });

  if (!user) {
    return null;
  }

  const preferences = user.notificationPreferences as
    | Record<string, boolean>
    | null;

  if (
    preferences &&
    preferences[preferenceField] === false
  ) {
    return null;
  }

  return tx.notification.create({
    data: {
      userId: user.id,
      type: input.type,
      title,
      message,
      referenceType: input.referenceType ?? null,
      referenceId: input.referenceId ?? null,
    },
  });
}

export async function notifyAllActiveUsers(
  input: Omit<CreateNotificationInput, "userId">,
  tx: DbClient = prisma,
) {
  const users = await tx.user.findMany({
    where: {
      status: RecordStatus.ACTIVE,
    },
    select: {
      id: true,
    },
  });

  const notifications = await Promise.all(
    users.map((user) =>
      createNotification(
        {
          ...input,
          userId: user.id,
        },
        tx,
      ),
    ),
  );

  return notifications.filter(
    (notification) => notification !== null,
  );
}
// Best effort after commit. Avoid a preference lookup and insert per recipient.
export async function notifyStockOut(referenceId: string, title: string, message: string) {
  try {
    const recipients = await prisma.user.findMany({
      where: { status: "ACTIVE", role: { is: { status: "ACTIVE",
        permissions: { some: { permission: { key: "stock_out.read" } } },
      } } },
      select: { id: true, notificationPreferences: { select: { stockOut: true } } },
    });
    const data = recipients.filter(user => user.notificationPreferences?.stockOut !== false)
      .map(user => ({ userId: user.id, type: "STOCK_OUT" as const, title, message,
        referenceType: "STOCK_OUT" as const, referenceId }));
    if (data.length) await prisma.notification.createMany({ data });
  } catch (error) {
    console.error("Stock Out saved but notification delivery failed", referenceId, error instanceof Error ? error.name : "unknown");
  }
}
