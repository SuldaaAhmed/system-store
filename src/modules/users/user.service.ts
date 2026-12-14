
import { prisma } from "@/lib/prisma";
import { userRepository } from "./user.repository";
import {
  validateCreate,
  validateUpdate,
} from "./user.validation";

import type { UserListQuery } from "./user.types";

const safeUserSelect = {
  id: true,
  name: true,
  username: true,
  email: true,
  roleId: true,
  status: true,
  createdAt: true,
  updatedAt: true,
  role: {
    include: {
      permissions: {
        include: {
          permission: true,
        },
      },
    },
  },
} as const;

async function ensureUniqueIdentity(
  tx: any,
  username: string | null | undefined,
  email: string | null | undefined,
  excludeUserId?: string
) {
  const conditions: any[] = [];

  if (username) {
    conditions.push({ username });
  }

  if (email) {
    conditions.push({ email });
  }

  if (conditions.length === 0) return;

  const existing = await tx.user.findFirst({
    where: {
      OR: conditions,
      ...(excludeUserId
        ? { id: { not: excludeUserId } }
        : {}),
    },
    select: {
      id: true,
      username: true,
      email: true,
    },
  });

  if (existing) {
    if (username && existing.username === username) {
      throw new Error("Username is already in use.");
    }

    if (email && existing.email === email) {
      throw new Error("Email is already in use.");
    }

    throw new Error("User account already exists.");
  }
}

async function ensureActiveRole(
  tx: any,
  roleId: string | null | undefined
) {
  if (!roleId) return;

  const role = await tx.role.findUnique({
    where: { id: roleId },
    select: {
      id: true,
      status: true,
    },
  });

  if (!role || role.status !== "ACTIVE") {
    throw new Error("Selected role does not exist or is inactive.");
  }
}

function isSuperAdmin(user: any): boolean {
  return (
    user?.role?.isSystem === true &&
    user?.role?.name === "Super Admin"
  );
}

export const userService = {
  list: (query: UserListQuery = {}) =>
    userRepository.list(query),

  get: (id: string) =>
    userRepository.get(id),

  create: async (input: unknown, _actorId?: string) => {
    const body = validateCreate(input);

    const bcrypt = await import("bcryptjs");
    const passwordHash = await bcrypt.hash(body.password, 12);

    return prisma.$transaction(async (tx) => {
      await ensureUniqueIdentity(
        tx,
        body.username,
        body.email
      );

      await ensureActiveRole(tx, body.roleId);

      return tx.user.create({
        data: {
          name: body.name ?? null,
          username: body.username ?? null,
          email: body.email ?? null,
          passwordHash,
          roleId: body.roleId ?? null,
          status: body.status ?? "ACTIVE",
        },
        select: safeUserSelect,
      });
    });
  },

  update: async (id: string, input: unknown) => {
    const data = validateUpdate(input);

    return prisma.$transaction(async (tx) => {
      const existing = await tx.user.findUnique({
        where: { id },
        include: {
          role: true,
        },
      });

      if (!existing) {
        throw new Error("User not found.");
      }

      const protectedAdmin = isSuperAdmin(existing);

      if (protectedAdmin && "roleId" in data) {
        throw new Error(
          "Super Admin role assignment is protected."
        );
      }

      if (
        protectedAdmin &&
        data.status === "INACTIVE"
      ) {
        throw new Error(
          "Super Admin account cannot be deactivated here."
        );
      }

      const nextUsername =
        "username" in data ? data.username : existing.username;

      const nextEmail =
        "email" in data ? data.email : existing.email;

      if (!nextUsername && !nextEmail) {
        throw new Error(
          "User must have a username or email."
        );
      }

      await ensureUniqueIdentity(
        tx,
        nextUsername,
        nextEmail,
        id
      );

      if ("roleId" in data) {
        await ensureActiveRole(tx, data.roleId);
      }

      return tx.user.update({
        where: { id },
        data,
        select: safeUserSelect,
      });
    });
  },

  remove: async (id: string) => {
    return prisma.$transaction(async (tx) => {
      const user = await tx.user.findUnique({
        where: { id },
        include: {
          role: true,
        },
      });

      if (!user) {
        throw new Error("User not found.");
      }

      if (user.status === "INACTIVE") {
        throw new Error("User is already inactive.");
      }

      if (isSuperAdmin(user)) {
        const otherActiveSuperAdmins = await tx.user.count({
          where: {
            id: { not: id },
            status: "ACTIVE",
            role: {
              is: {
                isSystem: true,
                name: "Super Admin",
                status: "ACTIVE",
              },
            },
          },
        });

        if (otherActiveSuperAdmins === 0) {
          throw new Error(
            "The last active Super Admin cannot be deactivated."
          );
        }
      }

      await tx.session.deleteMany({
        where: { userId: id },
      });

      return tx.user.update({
        where: { id },
        data: {
          status: "INACTIVE",
        },
        select: {
          id: true,
          name: true,
          username: true,
          email: true,
          roleId: true,
          status: true,
          updatedAt: true,
        },
      });
    });
  },
};
