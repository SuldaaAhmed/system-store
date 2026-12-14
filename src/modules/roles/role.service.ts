
import { prisma } from "@/lib/prisma";

import { roleRepository } from "./role.repository";

import {
  validateCreate,
  validateUpdate,
  validatePermissionIds,
} from "./role.validation";

import type {
  RoleListQuery,
} from "./role.types";

export const roleService = {
  list: (query: RoleListQuery = {}) =>
    roleRepository.list(query),

  get: (id: string) =>
    roleRepository.get(id),

  create: async (input: unknown, _actorId?: string) => {
    const data = validateCreate(input);

    return roleRepository.create(data);
  },

  update: async (id: string, input: unknown) => {
    const data = validateUpdate(input);

    const role = await prisma.role.findUnique({
      where: { id },
    });

    if (!role) {
      throw new Error("Role not found.");
    }

    if (role.isSystem && role.name === "Super Admin") {
      throw new Error("Super Admin role is protected.");
    }

    return roleRepository.update(id, data);
  },

  remove: async (id: string) => {
    const role = await prisma.role.findUnique({
      where: { id },
    });

    if (!role) {
      throw new Error("Role not found.");
    }

    if (role.isSystem && role.name === "Super Admin") {
      throw new Error("Super Admin role cannot be deactivated.");
    }

    const assignedUsers = await prisma.user.count({
      where: { roleId: id },
    });

    if (assignedUsers > 0) {
      throw new Error(
        "Role is assigned to users. Reassign those users before deactivating this role."
      );
    }

    return roleRepository.deactivate(id);
  },

  assignPermissions: async (
    roleId: string,
    permissionIds: unknown
  ) => {
    const validPermissionIds =
      validatePermissionIds(permissionIds);

    return prisma.$transaction(async (tx) => {
      const role = await tx.role.findUnique({
        where: { id: roleId },
      });

      if (!role) {
        throw new Error("Role not found.");
      }

      if (role.isSystem && role.name === "Super Admin") {
        throw new Error(
          "Super Admin permissions are protected."
        );
      }

      const permissionCount = await tx.permission.count({
        where: {
          id: {
            in: validPermissionIds,
          },
        },
      });

      if (permissionCount !== validPermissionIds.length) {
        throw new Error(
          "One or more permissions do not exist."
        );
      }

      await tx.rolePermission.deleteMany({
        where: { roleId },
      });

      if (validPermissionIds.length > 0) {
        await tx.rolePermission.createMany({
          data: validPermissionIds.map((permissionId) => ({
            roleId,
            permissionId,
          })),
        });
      }

      return tx.role.findUnique({
        where: { id: roleId },
        include: {
          permissions: {
            include: {
              permission: true,
            },
          },
          _count: {
            select: {
              users: true,
            },
          },
        },
      });
    });
  },
};
