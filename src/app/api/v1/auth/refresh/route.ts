import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession, deleteSession, createSession } from "@/lib/session";

export async function POST(request: NextRequest) {
  try {
    const oldToken = request.cookies.get("store_session")?.value;
    if (!oldToken) return NextResponse.json({ success: false, message: "Authentication required." }, { status: 401 });
    const current = await getSession(oldToken);
    if (!current || current.user.status !== "ACTIVE") {
      const response = NextResponse.json({ success: false, message: "Session expired. Please login again." }, { status: 401 });
      response.cookies.set("store_session", "", { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 0 });
      return response;
    }
    const next = await prisma.$transaction(async (tx) => {
      const active = await tx.user.updateMany({
        where: { id: current.userId, status: "ACTIVE" },
        data: { status: "ACTIVE" },
      });
      if (!active.count || current.expires <= new Date()) return null;
      const removed = await deleteSession(oldToken, tx);
      return removed?.count ? createSession(current.userId, tx) : null;
    });
    if (!next) return NextResponse.json({ success: false, message: "Session expired. Please login again." }, { status: 401 });
    const response = NextResponse.json({ success: true, message: "Session refreshed.", data: { expiresAt: next.expires } });
    response.cookies.set("store_session", next.token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: Math.floor((next.expires.getTime() - Date.now()) / 1000) });
    return response;
  } catch (error) {
    console.error("SESSION REFRESH ERROR", error);
    return NextResponse.json({ success: false, message: "Unable to refresh session." }, { status: 500 });
  }
}