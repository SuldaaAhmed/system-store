import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permission-guard";

export async function GET(request: NextRequest) {
  try {
    const auth = await requirePermission(request, "roles.read");
    if (auth.response) return auth.response;
    if (!auth.user) return NextResponse.json({ success: false, message: "Authentication required." }, { status: 401 });
    const data = await prisma.permission.findMany({ orderBy: [{ module: "asc" }, { action: "asc" }], select: { id: true, key: true, module: true, action: true, description: true } });
    const grouped = data.reduce<Record<string, typeof data>>((acc, item) => {
      (acc[item.module] ??= []).push(item);
      return acc;
    }, {});
    return NextResponse.json({ success: true, data, grouped });
  } catch (error) {
    console.error("PERMISSIONS LIST ERROR", error);
    return NextResponse.json({ success: false, message: "Unable to retrieve permissions." }, { status: 500 });
  }
}