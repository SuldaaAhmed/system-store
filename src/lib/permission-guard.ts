
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth, type AuthResult } from "@/lib/auth-guard";

export async function requirePermission(
  request: NextRequest,
  permissionKey: string,
  { superAdminOnly = false } = {}
): Promise<AuthResult> {
  const auth = await requireAuth(request);

  if (auth.response || !auth.user) {
    return auth;
  }

  const role = auth.user.role;
  const isSuperAdmin = role?.isSystem && role.name === "Super Admin" && role.status === "ACTIVE";
  if (isSuperAdmin) return auth;

  if (superAdminOnly || !auth.user.roleId) {
    return {
      user: null,
      response: NextResponse.json(
        {
          success: false,
          message: superAdminOnly ? "Super Admin access is required." : "You do not have an assigned role.",
        },
        { status: 403 }
      ),
    };
  }

  try {
    const hasPermission = await prisma.rolePermission.findFirst({
      where: {
        roleId: auth.user.roleId,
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

    if (!hasPermission) {
      return {
        user: null,
        response: NextResponse.json(
          {
            success: false,
            message: "You do not have permission to perform this action.",
          },
          { status: 403 }
        ),
      };
    }

    return {
      user: auth.user,
      response: null,
    };
  } catch (error) {
    console.error("Permission verification error:", error);

    return {
      user: null,
      response: NextResponse.json(
        {
          success: false,
          message: "Unable to verify permissions.",
        },
        { status: 500 }
      ),
    };
  }
}
