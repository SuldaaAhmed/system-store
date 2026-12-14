import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permission-guard";

export async function GET(request: NextRequest) {
  const auth = await requirePermission(request, "settings.read");
  if (auth.response) return auth.response;
    if (!auth.user) return NextResponse.json({ success: false, message: "Authentication required." }, { status: 401 });
  const data = await prisma.storeSettings.findUnique({ where: { id: "default" }, select: { defaultMinimumStock: true, allowNegativeStock: true, defaultUnit: true } });
  return NextResponse.json({ success: true, data });
}

export async function PATCH(request: NextRequest) {
  try {
    const auth = await requirePermission(request, "settings.update");
    if (auth.response) return auth.response;
    if (!auth.user) return NextResponse.json({ success: false, message: "Authentication required." }, { status: 401 });
    const body = await request.json();
    const data: { defaultMinimumStock?: number; allowNegativeStock?: boolean; defaultUnit?: string } = {};
    if (body.defaultMinimumStock !== undefined) {
      if (!Number.isInteger(body.defaultMinimumStock) || body.defaultMinimumStock < 0) return NextResponse.json({ success: false, message: "defaultMinimumStock must be a non-negative integer." }, { status: 400 });
      data.defaultMinimumStock = body.defaultMinimumStock;
    }
    if (body.allowNegativeStock !== undefined) {
      if (typeof body.allowNegativeStock !== "boolean") return NextResponse.json({ success: false, message: "allowNegativeStock must be boolean." }, { status: 400 });
      if (body.allowNegativeStock) return NextResponse.json({ success: false, message: "Negative stock is disabled by system policy." }, { status: 400 });
      data.allowNegativeStock = false;
    }
    if (body.defaultUnit !== undefined) {
      if (typeof body.defaultUnit !== "string" || !body.defaultUnit.trim() || body.defaultUnit.length > 30) return NextResponse.json({ success: false, message: "Invalid defaultUnit." }, { status: 400 });
      data.defaultUnit = body.defaultUnit.trim();
    }
    const result = await prisma.storeSettings.upsert({ where: { id: "default" }, create: { id: "default", ...data, allowNegativeStock: false }, update: data });
    await prisma.activityLog.create({ data: { userId: auth.user.id, action: "UPDATE", module: "SETTINGS", description: "Inventory settings updated.", newData: data } });
    return NextResponse.json({ success: true, data: result });
  } catch (error) {
    console.error("INVENTORY SETTINGS UPDATE ERROR", error);
    return NextResponse.json({ success: false, message: "Unable to update inventory settings." }, { status: 500 });
  }
}