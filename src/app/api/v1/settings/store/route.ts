import { NextRequest, NextResponse } from "next/server";
import type { StoreSettings } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permission-guard";

const text = (max: number) => z.string().trim().max(max).nullish();
const time = z.union([z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/), z.literal("")]).nullish();
const settings = z.strictObject({
  storeName: z.string().trim().min(1).max(120).optional(),
  address: text(200), phone: text(30), tagline: text(120),
  email: z.union([z.email(), z.literal("")]).nullish(),
  website: z.union([z.url({ protocol: /^https?$/ }), z.literal("")]).nullish(),
  timezone: z.string().refine(value => {
    try { new Intl.DateTimeFormat("en", { timeZone: value }); return true; }
    catch { return false; }
  }).optional(),
  logoUrl: text(2048), dateFormat: z.string().trim().min(1).max(50).optional(),
  openingTime: time, closingTime: time, receiptFooter: text(200),
  lowStockThreshold: z.number().int().min(0).max(2147483647).optional(),
  currency: z.literal("KES").optional(),
});

function profile(row: StoreSettings | null) {
  return {
    storeName: row?.storeName ?? "My Store", currency: "KES",
    address: row?.address ?? "", phone: row?.phone ?? "", email: row?.email ?? "",
    tagline: row?.tagline ?? "", website: row?.website ?? "", logoUrl: row?.logoUrl ?? null,
    timezone: row?.timezone ?? "Africa/Nairobi", dateFormat: row?.dateFormat ?? "dd/MM/yyyy",
    openingTime: row?.openingTime ?? "", closingTime: row?.closingTime ?? "",
    receiptFooter: row?.pdfFooter ?? "", lowStockThreshold: row?.defaultMinimumStock ?? 5,
  };
}

export async function GET(request: NextRequest) {
  const auth = await requirePermission(request, "settings.read");
  if (auth.response || !auth.user) return auth.response;
  const row = await prisma.storeSettings.findUnique({ where: { id: "default" } });
  return NextResponse.json({ success: true, data: profile(row) });
}

async function updateStore(request: NextRequest) {
  const auth = await requirePermission(request, "settings.update");
  if (auth.response || !auth.user) return auth.response;
  const parsed = settings.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ success: false, message: "Invalid store settings. Currency is fixed to KES." }, { status: 400 });
  const { lowStockThreshold, receiptFooter, ...fields } = parsed.data;
  delete fields.currency;
  const data = {
    ...fields,
    ...(lowStockThreshold !== undefined ? { defaultMinimumStock: lowStockThreshold } : {}),
    ...(receiptFooter !== undefined ? { pdfFooter: receiptFooter } : {}),
  };
  try {
    const row = await prisma.$transaction(async tx => {
      const result = await tx.storeSettings.upsert({ where: { id: "default" }, create: { id: "default", ...data }, update: data });
      await tx.activityLog.create({ data: { userId: auth.user.id, action: "UPDATE", module: "SETTINGS",
        description: "Store profile settings updated.", newData: data } });
      return result;
    });
    return NextResponse.json({ success: true, data: profile(row) });
  } catch (error) {
    console.error("Store settings update failed", error);
    return NextResponse.json({ success: false, message: "Unable to update store settings." }, { status: 500 });
  }
}

export { updateStore as PATCH, updateStore as PUT };
