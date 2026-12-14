import { Prisma } from "@prisma/client";

export function parseDateRange(params: URLSearchParams, field = "date") {
  const fromRaw = params.get("startDate") ?? params.get("dateFrom");
  const toRaw = params.get("endDate") ?? params.get("dateTo");
  if (!fromRaw && !toRaw) return {};
  const range: { gte?: Date; lte?: Date } = {};
  if (fromRaw) {
    const from = new Date(fromRaw);
    if (Number.isNaN(from.getTime())) throw new Error("Invalid start date.");
    from.setHours(0, 0, 0, 0);
    range.gte = from;
  }
  if (toRaw) {
    const to = new Date(toRaw);
    if (Number.isNaN(to.getTime())) throw new Error("Invalid end date.");
    to.setHours(23, 59, 59, 999);
    range.lte = to;
  }
  return { [field]: range } as Record<string, { gte?: Date; lte?: Date }>;
}

export function containsInsensitive(value: string) {
  return { contains: value.trim(), mode: Prisma.QueryMode.insensitive } as const;
}

export function readSearch(params: URLSearchParams) {
  return (params.get("search") ?? "").trim().slice(0, 120);
}