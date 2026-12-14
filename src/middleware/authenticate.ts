
import { NextRequest, NextResponse } from "next/server";
import { RecordStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";

// ==========================================
// AUTHENTICATED USER TYPE
// ==========================================

export type AuthenticatedUser = {
  id: string;
  name: string | null;
  username: string | null;
  roleId: string | null;
  roleName: string | null;
  permissions: string[];
};

// ==========================================
// AUTHENTICATION RESULT
// ==========================================

export type AuthenticationResult =
  | {
      user: AuthenticatedUser;
      response: null;
    }
  | {
      user: null;
      response: NextResponse;
    };

// ==========================================
// CLEAR SESSION COOKIE
// ==========================================

function clearSessionCookie(response: NextResponse): NextResponse {
  response.cookies.set("store_session", "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: new Date(0),
  });

  return response;
}

// ==========================================
// AUTHENTICATION ERROR RESPONSE
// ==========================================

function authenticationError(
  message: string,
  status: number,
  clearCookie = false
): AuthenticationResult {
  const response = NextResponse.json(
    {
      success: false,
      message,
    },
    { status }
  );

  return {
    user: null,
    response: clearCookie
      ? clearSessionCookie(response)
      : response,
  };
}

// ==========================================
// AUTHENTICATE REQUEST
// ==========================================

export async function authenticate(
  request: NextRequest
): Promise<AuthenticationResult> {
  try {
    // 1. Read raw token from cookie
    const sessionToken = request.cookies.get("store_session")?.value;

    if (!sessionToken) {
      return authenticationError(
        "Authentication required. Please login.",
        401
      );
    }

    // 2. Validate session using existing SHA-256 helper
    const session = await getSession(sessionToken);

    if (!session) {
      return authenticationError(
        "Invalid or expired session. Please login again.",
        401,
        true
      );
    }

    // 3. Fetch current user with role permissions
    const user = await prisma.user.findUnique({
      where: {
        id: session.user.id,
      },
      include: {
        role: {
          include: {
            permissions: {
              include: {
                permission: {
                  select: {
                    key: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    
    // 4. Verify user exists
    if (!user) {
      return authenticationError(
        "Invalid session. Please login again.",
        401,
        true
      );
    }

    // 5. Verify user account status
    if (user.status !== RecordStatus.ACTIVE) {
      return authenticationError(
        "Your account is inactive. Contact administrator.",
        403,
        true
      );
    }

    // 6. Extract permissions
    const permissions =
      user.role?.permissions.map(
        (rolePermission) => rolePermission.permission.key
      ) ?? [];

    // 7. Build authenticated user
    const authenticatedUser: AuthenticatedUser = {
      id: user.id,
      name: user.name,
      username: user.username,
      roleId: user.roleId,
      roleName: user.role?.name ?? null,
      permissions,
    };

    // 8. Return authenticated user
    return {
      user: authenticatedUser,
      response: null,
    };
  } catch (error) {
    console.error("Authentication middleware error:", error);

    return {
      user: null,
      response: NextResponse.json(
        {
          success: false,
          message: "Authentication failed.",
        },
        { status: 500 }
      ),
    };
  }
}
