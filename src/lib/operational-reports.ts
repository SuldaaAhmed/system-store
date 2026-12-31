import { MAIN_WAREHOUSE, transferScope, warehouseScope, type TransferActor } from "@/modules/stock-out/transfer.service";
import { prisma } from "@/lib/prisma";
import { readSearch } from "@/lib/filters";

export type ReportKey =
  | "adjustments" | "categories" | "customers" | "damaged-products" | "deliveries"
  | "inventory" | "low-stock" | "out-of-stock" | "products" | "reservations"
  | "samples" | "stock-in" | "stock-out" | "transfers" | "users" | "verifications";

export async function fetchOperationalReport(key: ReportKey, params: URLSearchParams, actor?: TransferActor) {
  const search = readSearch(params);
  const from = params.get("startDate");
  const to = params.get("endDate");
  const start = from ? new Date(from) : undefined;
  const end = to ? new Date(to) : undefined;
  if (start && Number.isNaN(start.getTime())) throw new Error("Invalid startDate.");
  if (end && Number.isNaN(end.getTime())) throw new Error("Invalid endDate.");
  if (start && /^\d{4}-\d{2}-\d{2}$/.test(from ?? "")) start.setUTCHours(0, 0, 0, 0);
  if (end && /^\d{4}-\d{2}-\d{2}$/.test(to ?? "")) end.setUTCHours(23, 59, 59, 999);
  const dateRange = (field: string): any => ({
    ...(start || end ? { [field]: { ...(start ? { gte: start } : {}), ...(end ? { lte: end } : {}) } } : {}),
  });

  switch (key) {
    case "adjustments":
      return prisma.adjustment.findMany({ where: { ...dateRange("createdAt"), ...(search ? { OR: [{ referenceNumber: { contains: search, mode: "insensitive" } }, { reason: { contains: search, mode: "insensitive" } }] } : {}) }, include: { createdBy: { select: { id: true, name: true, username: true } }, approvedBy: { select: { id: true, name: true, username: true } }, items: { include: { product: { select: { id: true, name: true, unit: true } } } } }, orderBy: { createdAt: "desc" }, take: 5000 });
    case "categories":
      return prisma.category.findMany({ where: search ? { name: { contains: search, mode: "insensitive" } } : {}, include: { _count: { select: { products: true } } }, orderBy: { name: "asc" }, take: 5000 });
    case "customers":
      return prisma.customer.findMany({ where: search ? { OR: [{ fullName: { contains: search, mode: "insensitive" } }, { phone: { contains: search } }, { email: { contains: search, mode: "insensitive" } }] } : {}, select: { id: true, fullName: true, phone: true, email: true, city: true, customerType: true, status: true, registrationDate: true }, orderBy: { fullName: "asc" }, take: 5000 });
    case "damaged-products":
      return prisma.damagedProduct.findMany({ where: { AND: [{ OR: [{ transferReceiptItemId: null }, ...(actor ? [{ warehouse: warehouseScope(actor) }] : [])] }], ...dateRange("damagedAt"), ...(search ? { OR: [{ referenceNumber: { contains: search, mode: "insensitive" } }, { reason: { contains: search, mode: "insensitive" } }, { product: { name: { contains: search, mode: "insensitive" } } }] } : {}) }, include: { product: { select: { name: true, unit: true } }, recordedBy: { select: { name: true, username: true } } }, orderBy: { damagedAt: "desc" }, take: 5000 });
    case "deliveries":
      return prisma.delivery.findMany({ where: { ...dateRange("pickedUpAt"), ...(search ? { OR: [{ referenceNumber: { contains: search, mode: "insensitive" } }, { deliveryStaff: { fullName: { contains: search, mode: "insensitive" } } }, { stockOut: { referenceNumber: { contains: search, mode: "insensitive" } } }] } : {}) }, include: { deliveryStaff: { select: { fullName: true, phone: true } }, stockOut: { select: { referenceNumber: true, type: true, customer: { select: { fullName: true } }, cashCustomerName: true, items: { include: { product: { select: { name: true } } } } } } }, orderBy: { pickedUpAt: "desc" }, take: 5000 });
    case "inventory":
    case "low-stock":
    case "out-of-stock": {
      const inventory = await prisma.inventory.findMany({ where: { warehouseId: "default-warehouse", product: { status: "ACTIVE", ...(search ? { name: { contains: search, mode: "insensitive" } } : {}) } }, include: { product: { include: { category: { select: { name: true } } } } }, orderBy: { product: { name: "asc" } }, take: 5000 });
      if (key === "low-stock") return inventory.filter(x => x.currentQuantity > 0 && x.currentQuantity <= x.product.minimumStock);
      if (key === "out-of-stock") return inventory.filter(x => x.currentQuantity === 0);
      return inventory;
    }
    case "products":
      return prisma.product.findMany({ where: search ? { OR: [{ name: { contains: search, mode: "insensitive" } }, { category: { name: { contains: search, mode: "insensitive" } } }] } : {}, include: { category: { select: { name: true } }, inventory: true }, orderBy: { name: "asc" }, take: 5000 });
    case "reservations":
      return prisma.reservation.findMany({ where: { ...dateRange("reservedAt"), ...(search ? { OR: [{ referenceNumber: { contains: search, mode: "insensitive" } }, { customer: { fullName: { contains: search, mode: "insensitive" } } }] } : {}) }, include: { customer: { select: { fullName: true, phone: true } }, createdBy: { select: { name: true, username: true } }, items: { include: { product: { select: { name: true, unit: true } } } } }, orderBy: { reservedAt: "desc" }, take: 5000 });
    case "samples":
      return prisma.stockOut.findMany({ where: { type: "SAMPLE", ...dateRange("date"), ...(search ? { OR: [{ referenceNumber: { contains: search, mode: "insensitive" } }, { sampleTakenBy: { contains: search, mode: "insensitive" } }, { sampleGivenTo: { contains: search, mode: "insensitive" } }] } : {}) }, include: { items: { include: { product: { select: { name: true, unit: true } } } }, recordedBy: { select: { name: true, username: true } } }, orderBy: { date: "desc" }, take: 5000 });
    case "stock-in":
      return prisma.stockIn.findMany({ where: { AND: [{ OR: [{ dispatchedTransferId: null }, ...(actor ? [{ dispatchedTransfer: { is: transferScope(actor, true) } }] : [])] }], ...dateRange("date"), ...(search ? { OR: [{ referenceNumber: { contains: search, mode: "insensitive" } }, { sourceStoreName: { contains: search, mode: "insensitive" } }, { customer: { fullName: { contains: search, mode: "insensitive" } } }] } : {}) }, include: { customer: { select: { fullName: true } }, receivedBy: { select: { name: true, username: true } }, items: { include: { product: { select: { name: true, unit: true } } } } }, orderBy: { date: "desc" }, take: 5000 });
    case "stock-out":
      return prisma.stockOut.findMany({ where: { ...(params.get("bonusOnly") === "true" ? { items: { some: { bonusQuantity: { gt: 0 } } } } : {}), AND: [{ OR: [{ transferStatus: null }, ...(actor ? [transferScope(actor)] : [])] }], ...dateRange("date"), ...(search ? { OR: [{ referenceNumber: { contains: search, mode: "insensitive" } }, { customer: { fullName: { contains: search, mode: "insensitive" } } }, { cashCustomerName: { contains: search, mode: "insensitive" } }] } : {}) }, include: { customer: { select: { fullName: true } }, recordedBy: { select: { name: true, username: true } }, items: { include: { product: { select: { name: true, unit: true } } } } }, orderBy: { date: "desc" }, take: 5000 });
    case "transfers": {
      const direction = params.get("direction");
      const reference = params.get("reference")?.trim();
      const store = params.get("store")?.trim();
      const product = params.get("product")?.trim();
      const contains = (value: string) => ({ contains: value, mode: "insensitive" as const });
      const shared = {
        ...dateRange("date"),
        ...(reference ? { referenceNumber: contains(reference) } : {}),
        ...(product ? { items: { some: { product: { name: contains(product) } } } } : {}),
      };
      const items = { include: { product: { select: { name: true, unit: true } } } };
      const [incoming, outgoing] = await Promise.all([
        direction === "OUT" ? [] : prisma.stockIn.findMany({
          where: { ...shared, type: "TRANSFER_IN",
            ...(store ? { sourceStoreName: contains(store) } : {}),
            ...(search ? { OR: [{ sourceStoreName: contains(search) }, { referenceNumber: contains(search) }] } : {}),
          },
          include: { items, receivedBy: { select: { name: true, username: true } },
            dispatchedTransfer: { select: { destinationWarehouse: { select: { name: true } } } } },
          orderBy: { date: "desc" }, take: 2500,
        }),
        direction === "IN" ? [] : prisma.stockOut.findMany({
          where: { ...shared, type: "TRANSFER_OUT",
            ...(store ? { destinationStoreName: contains(store) } : {}),
            ...(search ? { OR: [{ destinationStoreName: contains(search) }, { referenceNumber: contains(search) }] } : {}),
          },
          include: { items, recordedBy: { select: { name: true, username: true } },
            sourceWarehouse: { select: { name: true } } },
          orderBy: { date: "desc" }, take: 2500,
        }),
      ]);
      return [
        ...incoming.map(row => ({
          id: row.id, direction: "IN", referenceNumber: row.referenceNumber, date: row.date,
          source: row.sourceStoreName ?? row.transferReference, destination: row.dispatchedTransfer?.destinationWarehouse?.name ?? MAIN_WAREHOUSE,
          createdBy: row.receivedBy.name ?? row.receivedBy.username, status: "COMPLETED",
          productCount: row.items.length,
          totalQuantity: row.items.reduce((sum, item) => sum + item.receivedQuantity + item.damagedQuantity + item.missingQuantity, 0),
          good: row.items.reduce((sum, item) => sum + item.receivedQuantity, 0),
          damaged: row.items.reduce((sum, item) => sum + item.damagedQuantity, 0),
          missing: row.items.reduce((sum, item) => sum + item.missingQuantity, 0),
        })),
        ...outgoing.map(row => ({
          id: row.id, direction: "OUT", referenceNumber: row.referenceNumber, date: row.date,
          source: row.sourceWarehouse?.name ?? MAIN_WAREHOUSE, destination: row.destinationStoreName,
          createdBy: row.recordedBy.name ?? row.recordedBy.username,
          status: row.transferStatus ?? row.status, productCount: row.items.length,
          totalQuantity: row.items.reduce((sum, item) => sum + item.quantity, 0),
        })),
      ].sort((a, b) => b.date.getTime() - a.date.getTime());
    }
    case "users":
      return prisma.user.findMany({ where: search ? { OR: [{ name: { contains: search, mode: "insensitive" } }, { username: { contains: search, mode: "insensitive" } }, { email: { contains: search, mode: "insensitive" } }] } : {}, select: { id: true, name: true, username: true, email: true, status: true, role: { select: { name: true } }, createdAt: true }, orderBy: { createdAt: "desc" }, take: 5000 });
    case "verifications":
      return prisma.stockVerification.findMany({ where: { ...dateRange("verificationDate"), ...(search ? { referenceNumber: { contains: search, mode: "insensitive" } } : {}) }, include: { createdBy: { select: { name: true, username: true } }, reviewedBy: { select: { name: true, username: true } }, approvedBy: { select: { name: true, username: true } }, items: { include: { product: { select: { name: true, unit: true } } } } }, orderBy: { verificationDate: "desc" }, take: 5000 });
  }
}