
import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/session";

type Session = NonNullable<Awaited<ReturnType<typeof getSession>>>;
type AuthUser = Session["user"];

export type AuthResult =
  | {
      user: AuthUser;
      response: null;
    }
  | {
      user: null;
      response: NextResponse;
    };

export async function requireAuth(
  request: NextRequest
): Promise<AuthResult> {
  const token = request.cookies.get("store_session")?.value;

  if (!token) {
    return {
      user: null,
      response: NextResponse.json(
        {
          success: false,
          message: "Authentication required. Please login.",
        },
        { status: 401 }
      ),
    };
  }

  try {
    const session = await getSession(token);

    if (!session || session.user.status !== "ACTIVE") {
      const response = NextResponse.json(
        {
          success: false,
          message: "Your session is invalid or expired.",
        },
        { status: 401 }
      );

      response.cookies.set("store_session", "", {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: 0,
      });

      return {
        user: null,
        response,
      };
    }

    return {
      user: session.user,
      response: null,
    };
  } catch (error) {
    console.error("Authentication error:", error);

    return {
      user: null,
      response: NextResponse.json(
        {
          success: false,
          message: "Unable to verify your session.",
        },
        { status: 500 }
      ),
    };
  }
}
