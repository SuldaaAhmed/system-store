import { NextRequest, NextResponse } from "next/server";
import { createActivityLog } from "@/services/activity-log.service";
import { getRolePermissions } from "@/lib/role-permission";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permission-guard";

// ==========================================
// HELPERS
// ==========================================

type RouteContext = {
  params: Promise<{ id: string }>;
};

async function getUserId(context: RouteContext) {
  const { id } = await context.params;
  return id;
}

function errorResponse(message: string, status: number) {
  return NextResponse.json(
    { success: false, message },
    { status }
  );
}

// ==========================================
// GET SINGLE USER
// ==========================================

export async function GET(
  request: NextRequest,
  context: RouteContext
) {
  try {
    const auth = await requirePermission(request, "users.read");

    if (auth.response) return auth.response;

    const id = await getUserId(context);

    if (!id) {
      return errorResponse("User ID is required.", 400);
    }

    const user = await prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        username: true,
        email: true,
        status: true,
        roleId: true,
        role: {
          select: {
            id: true,
            name: true,
          },
        },
        createdAt: true,
        updatedAt: true,
        activityLogs: {
          where: { action: "LOGIN" }, orderBy: { createdAt: "desc" }, take: 1,
          select: { createdAt: true },
        },
      },
    });

    if (!user) {
      return errorResponse("User not found.", 404);
    }

    const { activityLogs, ...details } = user;
    return NextResponse.json(
      {
        success: true,
        message: "User retrieved successfully.",
        data: {
          ...details,
          lastLoginAt: activityLogs[0]?.createdAt ?? null,
          permissions: user.roleId ? await getRolePermissions(user.roleId) : [],
        },
      },
      {
        status: 200,
        headers: { "Cache-Control": "no-store" },
      }
    );
  } catch (error) {
    console.error("GET SINGLE USER ERROR:", error);

    return errorResponse("Unable to retrieve user.", 500);
  }
}

// ==========================================
// UPDATE USER
// ==========================================

export async function PATCH(
  request: NextRequest,
  context: RouteContext
) {
  try {
    const auth = await requirePermission(request, "users.update", { superAdminOnly: true });

    if (auth.response) return auth.response;

    const id = await getUserId(context);

    if (!id) {
      return errorResponse("User ID is required.", 400);
    }

    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return errorResponse("Invalid JSON request body.", 400);
    }

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return errorResponse("Invalid request data.", 400);
    }

    const data = body as Record<string, unknown>;

    if (auth.user.id === id) return errorResponse("Use profile settings to edit your own account.", 403);

    // Only these fields can be updated.
    const allowedFields = [
      "name",
      "username",
      "email",
      "roleId",
      "status",
    ];

    const unknownFields = Object.keys(data).filter(
      (key) => !allowedFields.includes(key)
    );

    if (unknownFields.length > 0) {
      return errorResponse(
        `Unsupported fields: ${unknownFields.join(", ")}`,
        400
      );
    }

    if (Object.keys(data).length === 0) {
      return errorResponse("No update data provided.", 400);
    }

    const existingUser = await prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        username: true,
        email: true,
        roleId: true,
        status: true,
        role: {
          select: {
            name: true,
          },
        },
      },
    });

    if (!existingUser) {
      return errorResponse("User not found.", 404);
    }

    // Protect Super Admin account.
    if (existingUser.role?.name === "Super Admin") {
      return errorResponse(
        "Super Admin account cannot be modified through this endpoint.",
        403
      );
    }

    const updateData: {
      name?: string;
      username?: string;
      email?: string | null;
      roleId?: string;
      status?: "ACTIVE" | "INACTIVE";
    } = {};

    // Name
    if ("name" in data) {
      if (typeof data.name !== "string" || !data.name.trim()) {
        return errorResponse("A valid name is required.", 400);
      }

      if (data.name.trim().length > 100) {
        return errorResponse("Name is too long.", 400);
      }

      updateData.name = data.name.trim();
    }

    // Username
    if ("username" in data) {
      if (
        typeof data.username !== "string" ||
        !/^[a-zA-Z0-9_.-]+$/.test(data.username.trim())
      ) {
        return errorResponse("Invalid username.", 400);
      }

      if (data.username.trim().length > 50) {
        return errorResponse("Username is too long.", 400);
      }

      updateData.username = data.username.trim();
    }

    // Email
    if ("email" in data) {
      if (data.email === null || data.email === "") {
        updateData.email = null;
      } else if (
        typeof data.email !== "string" ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email.trim())
      ) {
        return errorResponse("Invalid email address.", 400);
      } else {
        updateData.email = data.email.trim().toLowerCase();
      }
    }

    // Role
    if ("roleId" in data) {
      if (typeof data.roleId !== "string" || !data.roleId.trim()) {
        return errorResponse("Invalid role ID.", 400);
      }

      const role = await prisma.role.findUnique({
        where: { id: data.roleId.trim() },
        select: {
          id: true,
          name: true,
          status: true,
        },
      });

      if (!role || role.status !== "ACTIVE") {
        return errorResponse("Selected role is unavailable.", 400);
      }

      if (role.name === "Super Admin") {
        return errorResponse(
          "You cannot assign the Super Admin role through this endpoint.",
          403
        );
      }

      updateData.roleId = role.id;
    }

    // Status
    if ("status" in data) {
      if (data.status !== "ACTIVE" && data.status !== "INACTIVE") {
        return errorResponse("Invalid user status.", 400);
      }

      updateData.status = data.status;
    }

    // Check duplicate username/email.
    if (updateData.username || updateData.email) {
      const duplicate = await prisma.user.findFirst({
        where: {
          id: { not: id },
          OR: [
            ...(updateData.username
              ? [{ username: updateData.username }]
              : []),
            ...(updateData.email
              ? [{ email: updateData.email }]
              : []),
          ],
        },
        select: { id: true },
      });

      if (duplicate) {
        return errorResponse(
          "Username or email is already registered.",
          409
        );
      }
    }

    const updatedUser = await prisma.$transaction(async (tx) => {
      const user = await tx.user.update({
      where: { id },
      data: updateData,
      select: {
        id: true,
        name: true,
        username: true,
        email: true,
        status: true,
        roleId: true,
        role: {
          select: {
            id: true,
            name: true,
          },
        },
        createdAt: true,
        updatedAt: true,
        activityLogs: {
          where: { action: "LOGIN" }, orderBy: { createdAt: "desc" }, take: 1,
          select: { createdAt: true },
        },
      },
    });

      if (updateData.status === "INACTIVE" || (updateData.roleId && updateData.roleId !== existingUser.roleId)) {
        await tx.session.deleteMany({ where: { userId: id } });
      }
      const roleChanged = user.roleId !== existingUser.roleId;
      const statusChanged = user.status !== existingUser.status;
      await createActivityLog({
        userId: auth.user.id, action: statusChanged ? "STATUS_CHANGE" : "UPDATE",
        module: "users", referenceType: "User", referenceId: id,
        description: roleChanged ? "User account updated and role changed." : "User account updated.",
        oldData: { roleId: existingUser.roleId, status: existingUser.status },
        newData: { roleId: user.roleId, status: user.status, fields: Object.keys(updateData) },
      }, tx);
      return user;
    });

    return NextResponse.json({
      success: true,
      message: "User updated successfully.",
      data: updatedUser,
    });
  } catch (error) {
    console.error("UPDATE USER ERROR:", error);

    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2002"
    ) {
      return errorResponse(
        "Username or email is already registered.",
        409
      );
    }

    return errorResponse("Unable to update user.", 500);
  }
}

// ==========================================
// DEACTIVATE USER
// ==========================================

export async function DELETE(
  request: NextRequest,
  context: RouteContext
) {
  try {
    const auth = await requirePermission(request, "users.delete", { superAdminOnly: true });

    if (auth.response) return auth.response;

    const id = await getUserId(context);

    if (!id) {
      return errorResponse("User ID is required.", 400);
    }

    const existingUser = await prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        status: true,
        role: {
          select: {
            name: true,
          },
        },
      },
    });

    if (!existingUser) {
      return errorResponse("User not found.", 404);
    }

    if (existingUser.role?.name === "Super Admin") {
      return errorResponse(
        "Super Admin account cannot be deactivated.",
        403
      );
    }

    if (existingUser.status === "INACTIVE") {
      return errorResponse("User is already inactive.", 400);
    }

    await prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id }, data: { status: "INACTIVE" } });
      await tx.session.deleteMany({ where: { userId: id } });
      await createActivityLog({
        userId: auth.user.id, action: "STATUS_CHANGE", module: "users",
        referenceType: "User", referenceId: id, description: "User account deactivated.",
      }, tx);
    });

    return NextResponse.json({
      success: true,
      message: "User deactivated successfully.",
    });
  } catch (error) {
    console.error("DEACTIVATE USER ERROR:", error);

    return errorResponse("Unable to deactivate user.", 500);
  }
}