import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { requirePermission } from "@/lib/permission-guard";

const fields = ["lowStock", "outOfStock", "stockIn", "stockOut", "delivery", "adjustment", "damagedProduct", "newProduct", "transferReceived", "stockVerification"] as const;

export async function GET(request: NextRequest) {
  const auth = await requirePermission(request, "settings.read");
  if (auth.response) return auth.response;
    if (!auth.user) return NextResponse.json({ success: false, message: "Authentication required." }, { status: 401 });
  const data = await prisma.userNotificationPreference.findUnique({ where: { userId: auth.user.id } });
  return NextResponse.json({ success: true, data: Object.fromEntries(fields.map(key => [key, data?.[key] ?? true])) });
}

export async function PATCH(request: NextRequest) {
  try {
    const auth = await requirePermission(request, "settings.update");
    if (auth.response) return auth.response;
    if (!auth.user) return NextResponse.json({ success: false, message: "Authentication required." }, { status: 401 });
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object" || Object.keys(body).some(k => !fields.some(field => field === k))) {
      return NextResponse.json({ success: false, message: "Invalid notification preferences." }, { status: 400 });
    }
    const data: Record<string, boolean> = {};
    for (const key of fields) if (key in body) {
      if (typeof body[key] !== "boolean") return NextResponse.json({ success: false, message: `${key} must be boolean.` }, { status: 400 });
      data[key] = body[key];
    }
    if (!Object.keys(data).length) return NextResponse.json({ success: false, message: "No notification preferences supplied." }, { status: 400 });
    const result = await prisma.userNotificationPreference.upsert({
      where: { userId: auth.user.id },
      create: { userId: auth.user.id, ...data } as Prisma.UserNotificationPreferenceUncheckedCreateInput,
      update: data as Prisma.UserNotificationPreferenceUpdateInput,
    });
    return NextResponse.json({ success: true, data: Object.fromEntries(fields.map(key => [key, result[key]])) });
  } catch (error) {
    console.error("NOTIFICATION SETTINGS ERROR", error);
    return NextResponse.json({ success: false, message: "Unable to update notification preferences." }, { status: 500 });
  }
}