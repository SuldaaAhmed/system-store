
import { NextRequest, NextResponse } from "next/server";
import {
  authenticate,
  type AuthenticatedUser,
} from "./authenticate";

// ==========================================
// AUTHORIZATION RESULT
// ==========================================

export type AuthorizationResult =
  | {
      user: AuthenticatedUser;
      response: null;
    }
  | {
      user: null;
      response: NextResponse;
    };

// ==========================================
// AUTHORIZE REQUEST
// ==========================================

export async function authorize(
  request: NextRequest,
  requiredPermissions: string | string[],
  mode: "ALL" | "ANY" = "ALL"
): Promise<AuthorizationResult> {
  const auth = await authenticate(request);

  if (auth.response) {
    return {
      user: null,
      response: auth.response,
    };
  }

  const permissions = Array.isArray(requiredPermissions)
    ? requiredPermissions
    : [requiredPermissions];

  if (permissions.length === 0) {
    return {
      user: auth.user,
      response: null,
    };
  }

  const hasPermission =
    mode === "ALL"
      ? permissions.every((permission) =>
          auth.user.permissions.includes(permission)
        )
      : permissions.some((permission) =>
          auth.user.permissions.includes(permission)
        );

  if (!hasPermission) {
    return {
      user: null,
      response: NextResponse.json(
        {
          success: false,
          message: "You do not have permission to perform this action.",
          requiredPermissions: permissions,
        },
        { status: 403 }
      ),
    };
  }

  return {
    user: auth.user,
    response: null,
  };
}

// ==========================================
// PERMISSION SHORTCUTS
// ==========================================

export const authorizeAny = (
  request: NextRequest,
  permissions: string[]
) => authorize(request, permissions, "ANY");

export const authorizeAll = (
  request: NextRequest,
  permissions: string[]
) => authorize(request, permissions, "ALL");
