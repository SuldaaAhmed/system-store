import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-guard";

export async function GET(request: NextRequest) {
  try {
    const auth = await requireAuth(request);
    if (auth.response) return auth.response;
    if (!auth.user) return NextResponse.json({ success: false, message: "Authentication required." }, { status: 401 });

    const user = await prisma.user.findUnique({
      where: { id: auth.user.id },
      select: { id: true, name: true, email: true, image: true, role: { select: { name: true } }, createdAt: true, updatedAt: true },
    });

    if (!user) return NextResponse.json({ success: false, message: "User not found." }, { status: 404 });

    return NextResponse.json({ success: true, data: {
      id: user.id,
      name: user.name ?? "",
      email: user.email ?? "",
      phone: null,
      avatarUrl: user.image,
      role: user.role?.name ?? "",
      lastLoginAt: null,
      createdAt: user.createdAt,
    } });
  } catch (error) {
    console.error("PROFILE GET ERROR", error);
    return NextResponse.json({ success: false, message: "Unable to retrieve profile." }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const auth = await requireAuth(request);
    if (auth.response) return auth.response;
    if (!auth.user) return NextResponse.json({ success: false, message: "Authentication required." }, { status: 401 });

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ success: false, message: "Invalid request data." }, { status: 400 });
    }

    const data = body as Record<string, unknown>;
    const update: { name?: string; email?: string; image?: string | null } = {};

    if (data.name !== undefined) {
      if (typeof data.name !== "string" || !data.name.trim() || data.name.trim().length > 100) {
        return NextResponse.json({ success: false, message: "Name is required and must be at most 100 characters." }, { status: 400 });
      }
      update.name = data.name.trim();
    }

    if (data.email !== undefined) {
      if (typeof data.email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email.trim())) {
        return NextResponse.json({ success: false, message: "A valid email address is required." }, { status: 400 });
      }
      update.email = data.email.trim();
    }

    if (data.avatarUrl !== undefined) {
      if (data.avatarUrl !== null && typeof data.avatarUrl !== "string") {
        return NextResponse.json({ success: false, message: "Invalid avatar URL." }, { status: 400 });
      }
      update.image = data.avatarUrl;
    }

    if (Object.keys(update).length === 0) {
      return NextResponse.json({ success: false, message: "No profile fields supplied." }, { status: 400 });
    }

    const user = await prisma.user.update({
      where: { id: auth.user.id },
      data: update,
      select: { id: true, name: true, email: true, image: true, role: { select: { name: true } }, createdAt: true },
    });

    return NextResponse.json({ success: true, message: "Profile updated.", data: {
      id: user.id,
      name: user.name ?? "",
      email: user.email ?? "",
      phone: null,
      avatarUrl: user.image,
      role: user.role?.name ?? "",
      lastLoginAt: null,
      createdAt: user.createdAt,
    } });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") {
      return NextResponse.json({ success: false, message: "Another account already uses this email." }, { status: 409 });
    }
    console.error("PROFILE UPDATE ERROR", error);
    return NextResponse.json({ success: false, message: "Unable to update profile." }, { status: 500 });
  }
}
