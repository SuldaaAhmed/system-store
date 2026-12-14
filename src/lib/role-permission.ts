import { prisma } from "@/lib/prisma";

export async function resolvePermissionKeys(input: unknown) {
  if (!Array.isArray(input) || input.length > 500 ||
      !input.every((key): key is string => typeof key === "string" && key.length > 0)) return null;
  const keys = [...new Set(input)];
  const permissions = await prisma.permission.findMany({
    where: { key: { in: keys } }, select: { id: true, key: true },
  });
  return permissions.length === keys.length ? permissions : null;
}

export async function hasRolePermission(
  roleId: string,
  permissionKey: string
): Promise<boolean> {
  if (!roleId || !permissionKey) {
    return false;
  }

  const permission = await prisma.rolePermission.findFirst({
    where: {
      roleId,
      permission: {
        key: permissionKey,
      },
      role: {
        status: "ACTIVE",
      },
    },
    select: {
      id: true,
    },
  });

  return permission !== null;
}

/**
 * Get all permission keys assigned to a role.
 */
export async function getRolePermissions(
  roleId: string
): Promise<string[]> {
  if (!roleId) {
    return [];
  }

  const role = await prisma.role.findUnique({
    where: { id: roleId },
    select: { name: true, status: true, isSystem: true },
  });
  if (role?.status === "ACTIVE" && role.isSystem && role.name === "Super Admin") {
    return (await prisma.permission.findMany({ select: { key: true } })).map(({ key }) => key);
  }

  const rolePermissions = await prisma.rolePermission.findMany({
    where: {
      roleId,
      role: {
        status: "ACTIVE",
      },
    },
    select: {
      permission: {
        select: {
          key: true,
        },
      },
    },
  });

  return rolePermissions.map(
    (item) => item.permission.key
  ).filter((key) =>
    (!key.startsWith("users.") || key === "users.read") &&
    (!key.startsWith("roles.") || key === "roles.read")
  );
}