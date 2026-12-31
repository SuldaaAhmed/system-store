import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permission-guard";
import { customerNameScore } from "@/services/customer-name-search";

export async function GET(request: NextRequest) {
  const auth = await requirePermission(request, "customers.create");
  if (auth.response) return auth.response;
  const name = request.nextUrl.searchParams.get("name")?.trim() ?? "";
  if (name.length < 3) return NextResponse.json({ success: true, data: [] });
  if (name.length > 160) return NextResponse.json({ success: false, message: "Customer name is too long." }, { status: 400 });
  const customers = await prisma.customer.findMany({
    select: { id: true, fullName: true, phone: true, status: true },
  });
  const matches = customers.map(customer => ({ ...customer, score: customerNameScore(name, customer.fullName) }))
    .filter(customer => customer.score > 0)
    .sort((a, b) => b.score - a.score || a.fullName.localeCompare(b.fullName))
    .slice(0, 5);
  return NextResponse.json({ success: true, data: matches }, { headers: { "Cache-Control": "no-store" } });
}
