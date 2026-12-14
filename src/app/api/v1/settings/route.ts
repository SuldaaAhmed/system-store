import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permission-guard";

export async function GET(request: NextRequest) {
  try {
    const auth = await requirePermission(request, "settings.read");
    if (auth.response) return auth.response;
    if (!auth.user) return NextResponse.json({ success: false, message: "Authentication required." }, { status: 401 });
    const data = await prisma.storeSettings.findUnique({ where: { id: "default" } });
    return NextResponse.json({ success: true, data });
  } catch (error) {
    console.error("SETTINGS GET ERROR", error);
    return NextResponse.json({ success: false, message: "Unable to retrieve settings." }, { status: 500 });
  }
}