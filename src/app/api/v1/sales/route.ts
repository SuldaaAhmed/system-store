import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requirePermission } from "@/lib/permission-guard";
import { prisma } from "@/lib/prisma";

const fields = z.object({
  name: z.string().trim().min(1).max(120),
  phone: z.string().trim().max(40).transform(value => value || null),
  note: z.string().trim().max(500).transform(value => value || null),
  isActive: z.boolean(),
});

export async function GET(request: NextRequest) {
  const options = request.nextUrl.searchParams.get("options") === "true";
  const correction = options && request.nextUrl.searchParams.get("correction") === "true";
  const auth = await requirePermission(request, correction ? "stock_out.update" : options ? "stock_out.create" : "sales.read");
  if (auth.response) return auth.response;
  const data = await prisma.sales.findMany({
    where: options ? { isActive: true } : {},
    select: { id: true, name: true, phone: !options, note: !options, isActive: !options },
    orderBy: [{ name: "asc" }, { id: "asc" }],
  });
  return NextResponse.json({ success: true, data }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: NextRequest) {
  const auth = await requirePermission(request, "sales.create");
  if (auth.response) return auth.response;
  const parsed = fields.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return invalid();
  const data = await prisma.sales.create({ data: parsed.data });
  return NextResponse.json({ success: true, data }, { status: 201 });
}

export async function PATCH(request: NextRequest) {
  const auth = await requirePermission(request, "sales.update");
  if (auth.response) return auth.response;
  const parsed = fields.extend({ id: z.string().min(1) }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return invalid();
  const { id, ...data } = parsed.data;
  const result = await prisma.sales.updateMany({ where: { id }, data });
  if (!result.count) return NextResponse.json({ success: false, message: "Sales record not found." }, { status: 404 });
  return NextResponse.json({ success: true, data: { id } });
}

function invalid() {
  return NextResponse.json({ success: false, message: "Check the Sales name, phone and notes." }, { status: 400 });
}
