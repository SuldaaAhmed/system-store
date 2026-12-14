import { NextRequest, NextResponse } from "next/server";
import { createActivityLog } from "@/services/activity-log.service";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-guard";
import { requirePermission } from "@/lib/permission-guard";
import { hashPassword, isStrongPassword, verifyPassword } from "@/lib/password";

type RouteContext = {
  params: Promise<{ id: string }>;
};

function response(message: string, status: number) {
  return NextResponse.json(
    { success: status >= 200 && status < 300, message },
    { status }
  );
}

function isValidPassword(password: string): boolean {
  return (
    password.length >= 8 &&
    new TextEncoder().encode(password).length <= 72
  );
}

// ==========================================
// PATCH: CHANGE OWN PASSWORD
// ==========================================

export async function PATCH(
  request: NextRequest,
  context: RouteContext
) {
  try {
    const auth = await requireAuth(request);

    if (auth.response || !auth.user) {
      return auth.response;
    }

    const { id } = await context.params;

    // Users can only change their own password.
    if (auth.user.id !== id) {
      return response(
        "You can only change your own password.",
        403
      );
    }

    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return response("Invalid JSON request body.", 400);
    }

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return response("Invalid request data.", 400);
    }

    const data = body as Record<string, unknown>;

    const currentPassword =
      typeof data.currentPassword === "string"
        ? data.currentPassword
        : "";

    const newPassword =
      typeof data.newPassword === "string"
        ? data.newPassword
        : "";

    const confirmPassword =
      typeof data.confirmPassword === "string"
        ? data.confirmPassword
        : "";

    if (!currentPassword || !newPassword || !confirmPassword) {
      return response(
        "Current password, new password and confirmation are required.",
        400
      );
    }

    if (!isValidPassword(newPassword)) {
      return response(
        "New password must be at least 8 characters and not exceed 72 bytes.",
        400
      );
    }

    if (newPassword !== confirmPassword) {
      return response("New passwords do not match.", 400);
    }

    if (currentPassword === newPassword) {
      return response(
        "New password must be different from the current password.",
        400
      );
    }

    const user = await prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        passwordHash: true,
        status: true,
      },
    });

    if (!user || user.status !== "ACTIVE" || !user.passwordHash) {
      return response("User account is unavailable.", 404);
    }

    const validCurrentPassword = await verifyPassword(
      currentPassword,
      user.passwordHash
    );

    if (!validCurrentPassword) {
      return response("Current password is incorrect.", 401);
    }

    const newPasswordHash = await hashPassword(newPassword);

    await prisma.$transaction([
      prisma.user.update({
        where: { id },
        data: { passwordHash: newPasswordHash },
      }),
      prisma.session.deleteMany({
        where: { userId: id },
      }),
    ]);

    const result = NextResponse.json({
      success: true,
      message: "Password changed successfully. Please login again.",
    });

    result.cookies.set("store_session", "", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 0,
    });

    return result;
  } catch (error) {
    console.error("CHANGE PASSWORD ERROR:", error);
    return response("Unable to change password.", 500);
  }
}

// ==========================================
// POST: ADMIN PASSWORD RESET
// ==========================================

export async function POST(
  request: NextRequest,
  context: RouteContext
) {
  try {
    const auth = await requirePermission(
      request,
      "users.reset_password", { superAdminOnly: true }
    );

    if (auth.response || !auth.user) {
      return auth.response;
    }

    const { id } = await context.params;

    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return response("Invalid JSON request body.", 400);
    }

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return response("Invalid request data.", 400);
    }

    const data = body as Record<string, unknown>;

    const newPassword =
      typeof data.newPassword === "string"
        ? data.newPassword
        : "";

    if (!isStrongPassword(newPassword)) {
      return response("Use at least 8 characters with a letter and a number, up to 72 bytes.", 400);
    }

    if (auth.user.id === id) {
      return response(
        "Use the change-password endpoint to change your own password.",
        400
      );
    }

    const targetUser = await prisma.user.findUnique({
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

    if (!targetUser) {
      return response("User not found.", 404);
    }

    if (targetUser.role?.name === "Super Admin") {
      return response(
        "Super Admin password cannot be reset through this endpoint.",
        403
      );
    }

    const passwordHash = await hashPassword(newPassword);

    await prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id }, data: { passwordHash } });
      await tx.session.deleteMany({ where: { userId: id } });
      await createActivityLog({
        userId: auth.user.id, action: "UPDATE", module: "users", referenceType: "User",
        referenceId: id, description: "User password reset and sessions revoked.",
      }, tx);
    });

    return NextResponse.json({
      success: true,
      message: "User password reset successfully. Previous sessions were terminated.",
    });
  } catch (error) {
    console.error("ADMIN PASSWORD RESET ERROR:", error);
    return response("Unable to reset user password.", 500);
  }
}