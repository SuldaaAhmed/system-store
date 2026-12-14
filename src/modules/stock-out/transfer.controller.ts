import { NextRequest, NextResponse } from "next/server";
import { ZodError } from "zod";
import { requirePermission } from "@/lib/permission-guard";
import { dispatchTransfer, receiveTransfer, TransferError, transferOptions } from "./transfer.service";

export async function transferRoute(request: NextRequest, direction: "in" | "out") {
  const write = request.method === "POST";
  const auth = await requirePermission(request, `stock_${direction}.${write ? "create" : "read"}`);
  if (auth.response) return auth.response;

  try {
    let data: unknown;
    if (write) {
      const body: unknown = await request.json();
      data = direction === "out" ? await dispatchTransfer(auth.user, body) : await receiveTransfer(auth.user, body);
    } else {
      data = await transferOptions(direction === "out");
    }
    return NextResponse.json({ success: true, data }, { status: write ? 201 : 200, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof TransferError) {
      return NextResponse.json({ success: false, message: error.message }, { status: error.status });
    }
    if (error instanceof ZodError || error instanceof SyntaxError) {
      const message = error instanceof ZodError
        ? error.issues.map(issue => `${issue.path.join(".")}: ${issue.message}`).join("; ")
        : "Invalid request body.";
      return NextResponse.json({ success: false, message }, { status: 400 });
    }
    console.error("Transfer request failed", error);
    return NextResponse.json({ success: false, message: "Unable to process transfer." }, { status: 500 });
  }
}
