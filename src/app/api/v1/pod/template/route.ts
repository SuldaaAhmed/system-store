import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permission-guard";
import { success, fail, templateFields } from "@/services/pod";
export async function GET(request: NextRequest) {
  const auth = await requirePermission(request, "pod.read");
  if (auth.response) return auth.response;
  return success(await prisma.podTemplate.findUnique({ where: { id: "default" } }));
}
export async function PUT(request: NextRequest) {
  const auth = await requirePermission(request, "pod.manage");
  if (auth.response) return auth.response;
  const parsed = templateFields.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail("Select a signature box inside the invoice.");
  return success(await prisma.podTemplate.upsert({ where: { id: "default" }, create: parsed.data, update: parsed.data }));
}
