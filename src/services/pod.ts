import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permission-guard";
import { PDFDocument } from "pdf-lib";
import { z } from "zod";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile, readFile, rm } from "node:fs/promises";
import path from "node:path";
import { defaultPodSignatureBox } from "./pod-template";
import { invoiceView, lockInvoice } from "./invoice-group";

export const templateFields = z.object({
  x: z.number().min(0).max(1), y: z.number().min(0).max(1),
  width: z.number().positive().max(1), height: z.number().positive().max(1),
}).refine(v => v.x + v.width <= 1 && v.y + v.height <= 1);
export const fail = (message: string, status = 400) => NextResponse.json({ success: false, message }, { status });
export const success = (data: unknown) => NextResponse.json({ success: true, data });
export const storageRoot = () => path.resolve(process.env.POD_STORAGE_DIR || "private/pod");

export async function podAccess(request: NextRequest, deliveryId: string, submit = false) {
  const auth = await requirePermission(request, submit ? "pod.create" : "pod.read");
  if (auth.response || !auth.user) return { response: auth.response! };
  const officer = await prisma.invoiceOfficer.findUnique({ where: { userId: auth.user.id } });
  const admin = auth.user.role?.isSystem && auth.user.role.name === "Super Admin";
  const manage = await requirePermission(request, "pod.manage");
  const all = admin || !manage.response;
  const delivery = await invoiceView(deliveryId);
  if (!delivery || !all && (!officer?.active || officer.id !== delivery.invoiceOfficerId || !delivery.readyAt && !delivery.pod)) {
    return { response: fail("Delivery not found.", 404) };
  }
  return { userId: auth.user.id, delivery };
}

export async function assignOfficer(tx: import("@prisma/client").Prisma.TransactionClient, value: unknown, driver: unknown, invoice: string | null) {
  if (value === undefined || value === null || value === "") return undefined;
  if (typeof value !== "string" || !driver || !invoice) throw new Error("POD_ASSIGNMENT");
  const officer = await tx.invoiceOfficer.findFirst({ where: { id: value, active: true, user: { status: "ACTIVE" } } });
  if (!officer) throw new Error("POD_ASSIGNMENT");
  return officer.id;
}

export function decodeImage(value: unknown) {
  if (typeof value !== "string" || value.length > 12_000_000) throw new Error("Image too large.");
  const match = /^data:image\/(png|jpeg);base64,([A-Za-z0-9+/=]+)$/.exec(value);
  if (!match) throw new Error("Upload a PNG or JPEG image.");
  return { bytes: Buffer.from(match[2], "base64"), png: match[1] === "png" };
}

export async function makePod(document: unknown, signature: unknown, box: z.infer<typeof templateFields> = defaultPodSignatureBox) {
  const original = decodeImage(document);
  const ink = decodeImage(signature);
  const pdf = await PDFDocument.create();
  const image = original.png ? await pdf.embedPng(original.bytes) : await pdf.embedJpg(original.bytes);
  if (image.width * image.height > 24_000_000) throw new Error("Image dimensions too large.");
  const mark = ink.png ? await pdf.embedPng(ink.bytes) : await pdf.embedJpg(ink.bytes);
  const page = pdf.addPage([image.width, image.height]);
  page.drawImage(image, { x: 0, y: 0, width: image.width, height: image.height });
  const fit = mark.scaleToFit(box.width * image.width, box.height * image.height);
  page.drawImage(mark, {
    x: box.x * image.width + (box.width * image.width - fit.width) / 2,
    y: image.height * (1 - box.y - box.height) + (box.height * image.height - fit.height) / 2,
    ...fit,
  });
  return { original, ink, final: await pdf.save() };
}

export async function storePod(deliveryId: string, userId: string, input: { receivedBy: string; document: unknown; signature: unknown; updatedAt: string }) {
  const template = await prisma.podTemplate.findUnique({ where: { id: "default" } });
  if (!template) throw new Error("Configure the invoice signature position first.");
  const result = await makePod(input.document, input.signature, template);
  const storageKey = randomUUID();
  const folder = path.join(storageRoot(), storageKey);
  await mkdir(folder, { recursive: true });
  try {
    await Promise.all([
      writeFile(path.join(folder, "original"), result.original.bytes),
      writeFile(path.join(folder, "signature"), result.ink.bytes),
      writeFile(path.join(folder, "signed.pdf"), result.final),
    ]);
    await prisma.$transaction(async tx => {
      const selected = await tx.delivery.findUniqueOrThrow({ where: { id: deliveryId } });
      if (!selected.invoiceGroupId) throw new Error("Mark this invoice Ready for Signature first.");
      const group = await lockInvoice(tx, selected.invoiceGroupId);
      const deliveries = await tx.delivery.findMany({ where: { invoiceGroupId: group.id }, include: { pod: true }, orderBy: [{ createdAt: "asc" }, { id: "asc" }] });
      if (!group.readyAt || group.updatedAt.toISOString() !== input.updatedAt || deliveries.some(delivery => delivery.status !== "DELIVERED" || delivery.pod)) {
        throw new Error("Invoice changed, is not ready, or POD already submitted. Reload.");
      }
      const leaderId = deliveries[0].id;
      const changed = await tx.delivery.updateMany({ where: { id: leaderId, pod: null }, data: { updatedAt: new Date() } });
      if (changed.count !== 1) throw new Error("Delivery changed or POD already submitted. Reload.");
      await tx.proofOfDelivery.create({ data: { deliveryId: leaderId, receivedBy: input.receivedBy, submittedById: userId, storageKey, templateVersion: template.updatedAt } });
      await tx.activityLog.create({ data: { userId, action: "UPDATE", module: "DELIVERIES", referenceType: "DELIVERY", referenceId: deliveryId, description: "Proof of delivery submitted for " + input.receivedBy } });
    });
  } catch (error) {
    await rm(folder, { recursive: true, force: true });
    throw error;
  }
}

export async function podFile(key: string, kind: string) {
  if (!/^[a-f0-9-]{36}$/.test(key) || !["original", "signature", "signed.pdf"].includes(kind)) throw new Error("Invalid file.");
  return readFile(path.join(storageRoot(), key, kind));
}
