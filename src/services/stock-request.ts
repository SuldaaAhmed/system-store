import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

// The database unique keys arbitrate races. A replay never re-runs inventory or notifications.
export async function stockRequest(request: Request, body: unknown, userId: string, incoming: boolean) {
  const key = z.uuid().safeParse(request.headers.get("Idempotency-Key"));
  if (!key.success || !body || typeof body !== "object" || Array.isArray(body)) {
    return { response: NextResponse.json({ success: false, message: "A valid Idempotency-Key and JSON object are required." }, { status: 400 }) };
  }
  const id = "ordinary:" + key.data.toLowerCase();
  const hash = createHash("sha256").update(JSON.stringify([
    new URL(request.url).pathname, userId, Object.entries(body).sort(([a], [b]) => a.localeCompare(b)),
  ])).digest("hex");
  const previous = incoming
    ? await prisma.stockIn.findUnique({ where: { receiptRequestId: id }, include: { items: { include: { product: true } } } })
    : await prisma.stockOut.findUnique({ where: { dispatchRequestId: id }, include: {
        items: { include: { product: true } }, customer: true, delivery: { include: { deliveryStaff: true } },
      } });
  if (previous) {
    const original = "receiptRequestHash" in previous ? previous.receiptRequestHash : previous.dispatchRequestHash;
    return { response: original === hash
      ? NextResponse.json({ success: true, data: previous, message: "Already recorded." })
      : NextResponse.json({ success: false, message: "Request ID already used for another operation." }, { status: 409 }) };
  }
  return { id, hash };
}

export function stockConflict(error: unknown) {
  if (!error || typeof error !== "object" || !("code" in error)) return;
  if (error.code === "P2034" || error.code === "P2002") {
    return NextResponse.json({ success: false, message: "Concurrent change. Retry the same request." }, { status: 409 });
  }
  if (error.code === "P2028") {
    return NextResponse.json({ success: false, message: "Transaction timed out. Retry the same request." }, { status: 503 });
  }
}
