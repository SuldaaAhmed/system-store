import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permission-guard";

export async function GET(request: NextRequest) {
  const auth = await requirePermission(request, "settings.read");
  if (auth.response) return auth.response;
    if (!auth.user) return NextResponse.json({ success: false, message: "Authentication required." }, { status: 401 });
  const data = await prisma.storeSettings.findUnique({ where: { id: "default" }, select: { pdfHeader: true, pdfFooter: true, pdfPageSize: true } });
  return NextResponse.json({ success: true, data });
}

export async function PATCH(request: NextRequest) {
  try {
    const auth = await requirePermission(request, "settings.update");
    if (auth.response) return auth.response;
    if (!auth.user) return NextResponse.json({ success: false, message: "Authentication required." }, { status: 401 });
    const body = await request.json();
    const data: { pdfHeader?: string | null; pdfFooter?: string | null; pdfPageSize?: string } = {};
    for (const key of ["pdfHeader", "pdfFooter"] as const) if (key in body) {
      if (body[key] !== null && typeof body[key] !== "string") return NextResponse.json({ success: false, message: `${key} must be a string or null.` }, { status: 400 });
      if (typeof body[key] === "string" && body[key].length > 2000) return NextResponse.json({ success: false, message: `${key} is too long.` }, { status: 400 });
      data[key] = body[key];
    }
    if (body.pdfPageSize !== undefined) {
      if (body.pdfPageSize !== "A4") return NextResponse.json({ success: false, message: "Only A4 page size is supported." }, { status: 400 });
      data.pdfPageSize = "A4";
    }
    const result = await prisma.storeSettings.upsert({ where: { id: "default" }, create: { id: "default", ...data }, update: data });
    await prisma.activityLog.create({ data: { userId: auth.user.id, action: "UPDATE", module: "SETTINGS", description: "PDF settings updated.", newData: data } });
    return NextResponse.json({ success: true, data: result });
  } catch (error) {
    console.error("PDF SETTINGS UPDATE ERROR", error);
    return NextResponse.json({ success: false, message: "Unable to update PDF settings." }, { status: 500 });
  }
}