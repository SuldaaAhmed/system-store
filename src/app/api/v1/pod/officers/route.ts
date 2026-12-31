import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permission-guard";
import { success, fail } from "@/services/pod";
export async function GET(request: NextRequest) {
  const options = request.nextUrl.searchParams.get("options") === "true";
  const auth = await requirePermission(request, options ? "stock_out.create" : "pod.manage");
  if (auth.response) return auth.response;
  const officers = await prisma.invoiceOfficer.findMany({ where: options ? { active: true, user: { status: "ACTIVE" } } : {}, orderBy: { fullName: "asc" } });
  const users = options ? [] : await prisma.user.findMany({ where: { status: "ACTIVE" }, select: { id: true, name: true, username: true } });
  return success({ officers, users });
}
export async function POST(request: NextRequest) {
  const auth = await requirePermission(request, "pod.manage");
  if (auth.response || !auth.user) return auth.response;
  const parsed = z.object({ userId: z.string().min(1), fullName: z.string().trim().min(1).max(120), phone: z.string().trim().max(40), active: z.boolean() }).strict().safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail("Check the officer details.");
  if (!await prisma.user.findUnique({ where: { id: parsed.data.userId, status: "ACTIVE" } })) return fail("Choose an active user.");
  const result = await prisma.$transaction(async tx => {
    const officer = await tx.invoiceOfficer.upsert({ where: { userId: parsed.data.userId }, create: parsed.data, update: parsed.data });
    await tx.activityLog.create({ data: { userId: auth.user!.id, action: "UPDATE", module: "DELIVERIES", description: "Saved invoice officer " + officer.fullName, referenceType: "USER", referenceId: officer.userId } });
    return officer;
  });
  return success(result);
}
