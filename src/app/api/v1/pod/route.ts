import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permission-guard";
import { invoiceLines, summarizeInvoice } from "@/services/invoice-group";
import { success } from "@/services/pod";
export async function GET(request: NextRequest) {
  const auth = await requirePermission(request, "pod.read");
  if (auth.response || !auth.user) return auth.response;
  const manager = await requirePermission(request, "pod.manage");
  const officer = await prisma.invoiceOfficer.findUnique({ where: { userId: auth.user.id } });
  if (manager.response && !officer?.active) return success([]);
  const deliveries = await prisma.delivery.findMany({
    where: manager.response
      ? { OR: [{ invoiceOfficerId: officer!.id }, { invoiceGroup: { is: { deliveries: { some: { invoiceOfficerId: officer!.id } } } } }] }
      : { OR: [{ invoiceOfficerId: { not: null } }, { invoiceGroupId: { not: null } }] },
    include: { ...invoiceLines, invoiceGroup: true },
    orderBy: { pickedUpAt: "desc" },
  });
  const groups = new Map<string, typeof deliveries>();
  for (const delivery of deliveries) {
    const key = delivery.invoiceGroupId ?? delivery.id;
    const members = groups.get(key) ?? [];
    members.push(delivery);
    groups.set(key, members);
  }
  const seen = new Set<string>();
  const data = [];
  for (const delivery of deliveries) {
    const key = delivery.invoiceGroupId ?? delivery.id;
    if (seen.has(key)) continue;
    seen.add(key);
    const members = groups.get(key)!;
    const view = summarizeInvoice(delivery, members, delivery.invoiceGroup);
    if (view && (!manager.response || view.readyAt || view.pod)) data.push(view);
  }
  return success(data);
}
