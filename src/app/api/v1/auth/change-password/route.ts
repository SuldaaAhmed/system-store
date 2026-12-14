import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-guard";
import { createActivityLog } from "@/services/activity-log.service";
import { verifyPassword, hashPassword, isStrongPassword } from "@/lib/password";
import { createSession } from "@/lib/session";

export async function PATCH(request: NextRequest) {
  try {
    const auth = await requireAuth(request);
    if (auth.response) return auth.response;
    if (!auth.user) return NextResponse.json({ success: false, message: "Authentication required." }, { status: 401 });
    const body = await request.json().catch(() => null);
    if (!body || typeof body.currentPassword !== "string" || typeof body.newPassword !== "string") {
      return NextResponse.json({ success: false, message: "Current password and new password are required." }, { status: 400 });
    }
    if (!isStrongPassword(body.newPassword)) {
      return NextResponse.json({ success: false, message: "Use at least 8 characters with a letter and a number, up to 72 bytes." }, { status: 400 });
    }
    const user = await prisma.user.findUnique({ where: { id: auth.user.id }, select: { id: true, passwordHash: true } });
    if (!user?.passwordHash || !(await verifyPassword(body.currentPassword, user.passwordHash))) {
      return NextResponse.json({ success: false, message: "Current password is incorrect." }, { status: 400 });
    }
    const passwordHash = await hashPassword(body.newPassword);
    const session = await prisma.$transaction(async (tx) => {
      const updated = await tx.user.updateMany({
        where: { id: user.id, passwordHash: user.passwordHash, status: "ACTIVE" },
        data: { passwordHash },
      });
      if (!updated.count) return null;
      await tx.session.deleteMany({ where: { userId: user.id } });
      await createActivityLog({
        userId: user.id, action: "UPDATE", module: "auth", referenceType: "User",
        referenceId: user.id, description: "User changed account password.",
      }, tx);
      return createSession(user.id, tx);
    });
    if (!session) return NextResponse.json({ success: false, message: "Account credentials changed. Sign in again." }, { status: 409 });
    const response = NextResponse.json({ success: true, message: "Password changed successfully." });
    response.cookies.set("store_session", session.token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: Math.floor((session.expires.getTime() - Date.now()) / 1000) });
    return response;
  } catch (error) {
    console.error("CHANGE PASSWORD ERROR", error);
    return NextResponse.json({ success: false, message: "Unable to change password." }, { status: 500 });
  }
}