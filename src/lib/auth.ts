import { createActivityLog } from "@/services/activity-log.service";
import { prisma } from "@/lib/prisma";
import { verifyPassword } from "@/lib/password";
import { createSession } from "@/lib/session";
import { getRolePermissions } from "@/lib/role-permission";

export async function loginUser(
  identifier: string,
  password: string
) {
  if (!identifier?.trim() || !password) {
    return {
      success: false as const,
      message: "Username/email and password are required.",
    };
  }

  const user = await prisma.user.findFirst({
    where: {
      OR: [
        { username: identifier.trim() },
        { email: identifier.trim().toLowerCase() },
      ],
    },
    select: {
      id: true,
      name: true,
      username: true,
      email: true,
      passwordHash: true,
      status: true,
      roleId: true,
      role: {
        select: {
          id: true,
          name: true,
          status: true,
        },
      },
    },
  });

  if (!user || !user.passwordHash) {
    return {
      success: false as const,
      message: "Invalid username/email or password.",
    };
  }

  if (user.status !== "ACTIVE" || user.role?.status === "INACTIVE") {
    return {
      success: false as const,
      message: "Invalid username/email or password.",
    };
  }

  const passwordIsValid = await verifyPassword(password, user.passwordHash);

  if (!passwordIsValid) {
    return {
      success: false as const,
      message: "Invalid username/email or password.",
    };
  }

  const session = await prisma.$transaction(async (tx) => {
    const stillValid = await tx.user.updateMany({
      where: { id: user.id, status: "ACTIVE", passwordHash: user.passwordHash },
      data: { status: "ACTIVE" },
    });
    if (!stillValid.count) return null;
    const created = await createSession(user.id, tx);
    await createActivityLog({
      userId: user.id, action: "LOGIN", module: "auth", referenceType: "User",
      referenceId: user.id, description: "User signed in.",
    }, tx);
    return created;
  });
  if (!session) return { success: false as const, message: "Invalid username/email or password." };
  const permissions = user.roleId
    ? await getRolePermissions(user.roleId)
    : [];

  return {
    success: true as const,
    message: "Login successful.",
    user: {
      id: user.id,
      name: user.name,
      username: user.username,
      email: user.email,
      roleId: user.roleId,
      role: user.role
        ? { id: user.role.id, name: user.role.name }
        : null,
      roleName: user.role?.name ?? null,
      permissions,
      status: user.status,
    },
    session,
  };
}