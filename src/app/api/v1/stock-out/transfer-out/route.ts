import type { NextRequest } from "next/server";
import { transferRoute } from "@/modules/stock-out/transfer.controller";

export function GET(request: NextRequest) {
  return transferRoute(request, "out");
}

export function POST(request: NextRequest) {
  return transferRoute(request, "out");
}
