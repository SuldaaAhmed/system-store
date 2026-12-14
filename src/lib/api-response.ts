import { NextResponse } from "next/server";

export function apiSuccess<T>(data: T, message = "Request completed.", status = 200) {
  return NextResponse.json({ success: true, message, data }, { status });
}

export function apiFailure(message: string, status = 400, code = "REQUEST_FAILED", details?: unknown) {
  return NextResponse.json(
    { success: false, error: { code, message, ...(details === undefined ? {} : { details }) } },
    { status }
  );
}