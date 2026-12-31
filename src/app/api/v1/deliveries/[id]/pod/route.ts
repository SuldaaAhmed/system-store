import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { podAccess, success, fail, storePod, podFile, makePod } from "@/services/pod";
import { prisma } from "@/lib/prisma";
type Context = { params: Promise<{ id: string }> };
export async function GET(request: NextRequest, context: Context) {
  const { id } = await context.params;
  const access = await podAccess(request, id);
  if (access.response) return access.response;
  const { delivery } = access;
  const kind = request.nextUrl.searchParams.get("file");
  if (!kind) {
    const submitter = delivery.pod ? await prisma.user.findUnique({ where: { id: delivery.pod.submittedById }, select: { name: true, username: true } }) : null;
    return success({ ...delivery, submittedByName: submitter?.name || submitter?.username || null });
  }
  if (!delivery.pod || !["original", "signature", "signed.pdf"].includes(kind)) return fail("Document not found.", 404);
  const bytes = await podFile(delivery.pod.storageKey, kind);
  const type = kind === "signed.pdf" ? "application/pdf" : bytes[0] === 137 ? "image/png" : "image/jpeg";
  return new NextResponse(new Uint8Array(bytes), { headers: {
    "Content-Type": type, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff",
    "Content-Disposition": 'inline; filename="' + (kind === "signed.pdf" ? "signed-invoice.pdf" : kind + (type === "image/png" ? ".png" : ".jpg")) + '"',
  } });
}
export async function POST(request: NextRequest, context: Context) {
  const { id } = await context.params;
  const access = await podAccess(request, id, true);
  if (access.response) return access.response;
  if (access.delivery.pod) return fail("POD already submitted.", 409);
  if (!access.delivery.readyAt) return fail("Wait until all goods are delivered and the invoice is marked Ready for Signature.", 409);
  const text = await request.text();
  if (text.length > 15_000_000) return fail("Upload is too large.", 413);
  let json: unknown;
  try { json = JSON.parse(text); } catch { return fail("Invalid request."); }
  const parsed = z.object({
    receivedBy: z.string().trim().min(1).max(120), updatedAt: z.iso.datetime(),
    document: z.string().max(12_000_000), signature: z.string().max(2_000_000),
    preview: z.boolean().optional(),
  }).strict().safeParse(json);
  if (!parsed.success) return fail("Check the document, signature and recipient.");
  if (access.delivery.updatedAt.toISOString() !== parsed.data.updatedAt) return fail("Delivery changed. Reload.", 409);
  try {
    if (parsed.data.preview) {
      const template = await prisma.podTemplate.findUnique({ where: { id: "default" } });
      if (!template) return fail("Configure the invoice signature position first.");
      const result = await makePod(parsed.data.document, parsed.data.signature, template);
      return new NextResponse(new Uint8Array(result.final), { headers: { "Content-Type": "application/pdf", "Cache-Control": "no-store" } });
    }
    await storePod(id, access.userId, parsed.data);
    return success({ id });
  } catch (error) { return fail(error instanceof Error ? error.message : "Unable to save POD.", 409); }
}
