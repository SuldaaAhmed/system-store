import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permission-guard";

export async function GET(request: NextRequest) {
  for (const key of ["deliveries.read", "delivery_staff.read"]) {
    const auth = await requirePermission(request, key);
    if (auth.response || !auth.user) return auth.response;
  }

  const params = request.nextUrl.searchParams;
  const start = params.get("startDate");
  const end = params.get("endDate");
  const from = start ? new Date(start) : null;
  const to = end ? new Date(end) : null;
  if ((from && isNaN(from.getTime())) || (to && isNaN(to.getTime())) || (from && to && from > to)) {
    return NextResponse.json({ success: false, message: "Invalid pickup dates." }, { status: 400 });
  }

  // Keep staff with no trips in the selected period. Only aggregate rows leave the database.
  const data = await prisma.$queryRaw`
    SELECT s.id, s."fullName" AS name, s.phone, s.status::text AS status,
      COUNT(d.id)::int AS total,
      (COUNT(*) FILTER (WHERE d.status = 'DELIVERED'))::int AS delivered,
      (COUNT(*) FILTER (WHERE d.status = 'NOT_DELIVERED'))::int AS failed,
      (COUNT(*) FILTER (WHERE d.status = 'ON_DELIVERY'))::int AS ongoing,
      (AVG(EXTRACT(EPOCH FROM (d."deliveredAt" - d."pickedUpAt")) / 60)
        FILTER (WHERE d.status = 'DELIVERED' AND d."deliveredAt" >= d."pickedUpAt"))::float8 AS "averageMinutes"
    FROM delivery_staff s
    LEFT JOIN deliveries d ON d."deliveryStaffId" = s.id
      ${from ? Prisma.sql`AND d."pickedUpAt" >= ${from}` : Prisma.empty}
      ${to ? Prisma.sql`AND d."pickedUpAt" <= ${to}` : Prisma.empty}
    GROUP BY s.id
    ORDER BY total DESC, s."fullName", s.id
  `;
  return NextResponse.json({ success: true, data });
}
