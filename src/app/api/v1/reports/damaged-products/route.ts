import { NextRequest } from "next/server";
import { reportRoute } from "@/lib/report-route";

export async function GET(request: NextRequest) {
  return reportRoute(request, "damaged-products");
}