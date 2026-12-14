import { ActivityAction, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

type DbClient = Prisma.TransactionClient | typeof prisma;

export type CreateActivityLogInput = {
  warehouseId?: string;
  userId?: string | null;
  action: ActivityAction;
  module: string;
  description: string;
  referenceType?: string | null;
  referenceId?: string | null;
  oldData?: Prisma.InputJsonValue | null;
  newData?: Prisma.InputJsonValue | null;
  ipAddress?: string | null;
  userAgent?: string | null;
};

export async function createActivityLog(
  input: CreateActivityLogInput,
  tx: DbClient = prisma,
) {
  const module = input.module.trim();
  const description = input.description.trim();

  if (!module) {
    throw new Error("Activity log module is required.");
  }

  if (!description) {
    throw new Error("Activity log description is required.");
  }

  return tx.activityLog.create({
    data: {
      warehouseId: input.warehouseId,
      userId: input.userId ?? null,
      action: input.action,
      module,
      description,
      referenceType: input.referenceType ?? null,
      referenceId: input.referenceId ?? null,
      oldData: input.oldData ?? Prisma.JsonNull,
      newData: input.newData ?? Prisma.JsonNull,
      ipAddress: input.ipAddress ?? null,
      userAgent: input.userAgent ?? null,
    },
  });
}