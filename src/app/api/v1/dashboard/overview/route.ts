
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permission-guard";

const NAIROBI_OFFSET = "+03:00";
const DEFAULT_WAREHOUSE = "default-warehouse";

function getNairobiDayRange() {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Nairobi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;

  if (!year || !month || !day) {
    throw new Error("Unable to determine Nairobi date.");
  }

  const date = `${year}-${month}-${day}`;
  const start = new Date(`${date}T00:00:00${NAIROBI_OFFSET}`);
  const end = new Date(start.getTime() + 86400000);

  return { start, end };
}

export async function GET(request: NextRequest) {
  try {
    const auth = await requirePermission(request, "dashboard.read");

    if (auth.response) return auth.response;

    if (!auth.user) {
      return NextResponse.json(
        { success: false, message: "Authentication required." },
        { status: 401 }
      );
    }

    const { start, end } = getNairobiDayRange();

    const [
      products,
      categories,
      customers,
      users,
      inventory,
      lowStock,
      outOfStock,
      stockInToday,
      stockOutToday,
      deliveries,
    ] = await Promise.all([
      prisma.product.count({
        where: { status: "ACTIVE" },
      }),

      prisma.category.count({
        where: { status: "ACTIVE" },
      }),

      prisma.customer.count({
        where: { status: "ACTIVE" },
      }),

      prisma.user.count({
        where: { status: "ACTIVE" },
      }),

      prisma.inventory.aggregate({
        where: {
          warehouseId: DEFAULT_WAREHOUSE,
          product: { status: "ACTIVE" },
        },
        _sum: { currentQuantity: true },
      }),

      prisma.inventory.count({
        where: {
          warehouseId: DEFAULT_WAREHOUSE,
          currentQuantity: { gt: 0 },
          product: {
            status: "ACTIVE",
            minimumStock: { gt: 0 },
          },
        },
      }).then(async () => {
        const rows = await prisma.inventory.findMany({
          where: {
            warehouseId: DEFAULT_WAREHOUSE,
            product: { status: "ACTIVE" },
          },
          select: {
            currentQuantity: true,
            product: {
              select: { minimumStock: true },
            },
          },
        });

        return rows.filter(
          (item) =>
            item.currentQuantity > 0 &&
            item.currentQuantity <= item.product.minimumStock
        ).length;
      }),

      prisma.inventory.count({
        where: {
          warehouseId: DEFAULT_WAREHOUSE,
          currentQuantity: 0,
          product: { status: "ACTIVE" },
        },
      }),

      prisma.stockIn.count({
        where: {
          date: {
            gte: start,
            lt: end,
          },
        },
      }),

      // Total quantity issued to customers today.
      prisma.stockOutItem.aggregate({
        where: {
          stockOut: {
            is: {
              date: {
                gte: start,
                lt: end,
              },
              status: "COMPLETED",
              type: {
                in: ["CUSTOMER", "CASH_CUSTOMER"],
              },
              OR: [
                { sourceWarehouseId: null },
                { sourceWarehouseId: DEFAULT_WAREHOUSE },
              ],
            },
          },
        },
        _sum: {
          quantity: true,
        },
      }),

      prisma.delivery.groupBy({
        by: ["status"],
        _count: { _all: true },
      }),
    ]);

    return NextResponse.json(
      {
        success: true,
        data: {
          products,
          categories,
          customers,
          users,
          totalStockQuantity: inventory._sum.currentQuantity ?? 0,
          lowStock,
          outOfStock,
          stockInToday,
          stockOutToday: stockOutToday._sum.quantity ?? 0,
          deliveries: Object.fromEntries(
            deliveries.map((item) => [
              item.status,
              item._count._all,
            ])
          ),
        },
      },
      {
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (error) {
    console.error("DASHBOARD OVERVIEW ERROR", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to load dashboard overview.",
      },
      { status: 500 }
    );
  }
}
