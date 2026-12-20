import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/lib/permission-guard";
import { correctIncident, incidentId } from "./incident";

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requirePermission(request, "stock_out.update", { superAdminOnly: true });
  if (auth.response || !auth.user) return auth.response;
  const { id } = await params;
  if (id !== incidentId || process.env.STOCK_OUT_CORRECTION_APPROVED_ID !== id) {
    return NextResponse.json({ success: false, message: "Correction is not enabled for this document." }, { status: 403 });
  }
  return correctIncident(auth.user.id, id, request.headers.get("Idempotency-Key"), await request.json().catch(() => null));
}
