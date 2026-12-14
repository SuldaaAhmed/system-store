import { NextRequest, NextResponse } from "next/server";
import { createActivityLog } from "@/services/activity-log.service";
import { prisma } from "@/lib/prisma";
import { deleteSession, getSession } from "@/lib/session";

export async function POST(request: NextRequest) {
  try {
    const token = request.cookies.get("store_session")?.value;

    if (token) {
      const session = await getSession(token);
      await prisma.$transaction(async (tx) => {
        const removed = await deleteSession(token, tx);
        if (removed?.count && session) await createActivityLog({
          userId: session.userId, action: "LOGOUT", module: "auth", referenceType: "User",
          referenceId: session.userId, description: "User signed out.",
        }, tx);
      });
    }

    const response = NextResponse.json({
      success: true,
      message: "Logout successful.",
    });

    response.cookies.set("store_session", "", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 0,
    });

    return response;
  } catch (error) {
    console.error("Logout API Error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Logout failed.",
      },
      { status: 500 }
    );
  }
}