import { warehouseScope } from "@/modules/stock-out/transfer.service";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permission-guard";

type Context = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, { params }: Context) {
  try {
    const auth = await requirePermission(request, "activity_logs.read");
    if (auth.response) return auth.response;
    if (!auth.user) return NextResponse.json({ success: false, message: "Authentication required." }, { status: 401 });
    const { id } = await params;
    const data = await prisma.activityLog.findUnique({
      where: { id, OR: [{ warehouseId: null }, { warehouse: warehouseScope(auth.user) }] },
      include: { user: { select: { id: true, name: true, username: true } } },
    });
    if (!data) return NextResponse.json({ success: false, message: "Activity log not found." }, { status: 404 });
    return NextResponse.json({ success: true, data });
  } catch (error) {
    console.error("ACTIVITY LOG DETAIL ERROR", error);
    return NextResponse.json({ success: false, message: "Unable to retrieve activity log." }, { status: 500 });
  }
}