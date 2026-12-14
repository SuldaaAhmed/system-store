import { NextRequest, NextResponse } from "next/server";
import { getSession, deleteSession } from "@/lib/session";
import { getRolePermissions } from "@/lib/role-permission";
import { prisma } from "@/lib/prisma";

export async function GET(request: NextRequest) {
  try {
    const token = request.cookies.get("store_session")?.value;

    if (!token) {
      return NextResponse.json(
        {
          success: false,
          message: "You are not authenticated.",
        },
        { status: 401 }
      );
    }

    const session = await getSession(token);

    if (!session || session.user.status !== "ACTIVE") {
      await deleteSession(token);

      const response = NextResponse.json(
        {
          success: false,
          message: "Your session is invalid or your account is inactive.",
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

      return response;
    }

    const role = session.user.roleId
      ? await prisma.role.findUnique({
          where: { id: session.user.roleId },
          select: { id: true, name: true, status: true },
        })
      : null;

    const permissions = session.user.roleId
      ? await getRolePermissions(session.user.roleId)
      : [];

    return NextResponse.json(
      {
        success: true,
        message: "Authenticated successfully.",
        user: {
          id: session.user.id,
          name: session.user.name,
          username: session.user.username,
          email: session.user.email,
          roleId: session.user.roleId,
          role: role
            ? { id: role.id, name: role.name }
            : null,
          roleName: role?.name ?? null,
          permissions,
          status: session.user.status,
        },
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (error) {
    console.error("Session Verification Error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to verify session.",
      },
      { status: 500 }
    );
  }
}