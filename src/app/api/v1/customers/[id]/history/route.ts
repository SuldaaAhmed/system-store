
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permission-guard";

// ==========================================
// ROUTE PARAMS
// ==========================================

type RouteContext = {
  params: Promise<{ id: string }>;
};

const NAIROBI_OFFSET = "+03:00";
const ONE_DAY_MS = 24 * 60 * 60 * 1000;

// ==========================================
// NAIROBI DATE RANGE
// ==========================================

function isValidDateOnly(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));

  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

function getNairobiDateRange(from: string, to: string) {
  const start = new Date(`${from}T00:00:00.000${NAIROBI_OFFSET}`);
  const endOfSelectedDay = new Date(
    `${to}T00:00:00.000${NAIROBI_OFFSET}`
  );

  return {
    gte: start,
    lt: new Date(endOfSelectedDay.getTime() + ONE_DAY_MS),
  };
}

// ==========================================
// GET CUSTOMER ACTIVITY HISTORY
// ==========================================

export async function GET(
  request: NextRequest,
  { params }: RouteContext
) {
  try {
    const auth = await requirePermission(request, "customers.read");

    if (auth.response) return auth.response;

    const { id } = await params;

    if (!id?.trim()) {
      return NextResponse.json(
        {
          success: false,
          message: "Customer ID is required.",
        },
        { status: 400 }
      );
    }

    // ==========================================
    // QUERY PARAMETERS
    // ==========================================

    const { searchParams } = new URL(request.url);

    const page = Math.max(
      1,
      Number.parseInt(searchParams.get("page") || "1", 10) || 1
    );

    const limit = Math.min(
      100,
      Math.max(
        1,
        Number.parseInt(searchParams.get("limit") || "10", 10) || 10
      )
    );

    const activityType = searchParams.get("type");
    const from = searchParams.get("from");
    const to = searchParams.get("to");

    if (
      activityType &&
      !["ALL", "STOCK_IN", "STOCK_OUT", "RESERVATION"].includes(activityType)
    ) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Type must be ALL, STOCK_IN, STOCK_OUT or RESERVATION.",
        },
        { status: 400 }
      );
    }

    // Date range must be supplied together.
    if ((from && !to) || (!from && to)) {
      return NextResponse.json(
        {
          success: false,
          message: "Both from and to dates are required.",
        },
        { status: 400 }
      );
    }

    if (
      from &&
      to &&
      (!isValidDateOnly(from) ||
        !isValidDateOnly(to) ||
        from > to)
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid date range.",
        },
        { status: 400 }
      );
    }

    const summaryDateFilter =
      from && to
        ? { date: getNairobiDateRange(from, to) }
        : {};

    // ==========================================
    // CUSTOMER
    // ==========================================

    const customer = await prisma.customer.findUnique({
      where: { id },
      select: {
        id: true,
        fullName: true,
        phone: true,
        email: true,
        customerType: true,
        status: true,
        registrationDate: true,
      },
    });

    if (!customer) {
      return NextResponse.json(
        {
          success: false,
          message: "Customer not found.",
        },
        { status: 404 }
      );
    }

    // ==========================================
    // PERMISSIONS
    // ==========================================

    const reservationsAuth = await requirePermission(
      request,
      "reservations.read"
    );

    const deliveryAuth = await requirePermission(
      request,
      "deliveries.read"
    );

    // ==========================================
    // RESERVATIONS HISTORY
    // ==========================================

    const reservations =
      reservationsAuth.response ||
      activityType === "STOCK_IN" ||
      activityType === "STOCK_OUT"
        ? []
        : await prisma.reservation.findMany({
            where: { customerId: id },
            include: {
              items: {
                include: {
                  product: {
                    select: {
                      name: true,
                      unit: true,
                    },
                  },
                },
              },
            },
          });

    const reservationHistory = reservations.map((row) => ({
      id: row.id,
      activityType: "RESERVATION",
      referenceNumber: row.referenceNumber,
      date: row.reservedAt,
      createdAt: row.createdAt,
      note: row.note,
      status:
        row.status === "ACTIVE" &&
        row.expiresAt &&
        row.expiresAt <= new Date()
          ? "EXPIRED"
          : row.status,
      items: row.items.map((item) => ({
        productId: item.productId,
        productName: item.product.name,
        unit: item.product.unit,
        quantity: item.quantity,
      })),
      totalQuantity: row.items.reduce(
        (total, item) => total + item.quantity,
        0
      ),
      totalItems: row.items.length,
    }));

    // ==========================================
    // ACTIVITY HISTORY QUERIES
    // ==========================================

    const stockInsPromise =
      activityType === "RESERVATION" ||
      activityType === "STOCK_OUT"
        ? Promise.resolve([])
        : prisma.stockIn.findMany({
            where: {
              customerId: id,
              type: "CUSTOMER_RETURN",
            },
            select: {
              id: true,
              referenceNumber: true,
              type: true,
              status: true,
              date: true,
              note: true,
              createdAt: true,
              items: {
                select: {
                  id: true,
                  productId: true,
                  receivedQuantity: true,
                  expectedQuantity: true,
                  note: true,
                  product: {
                    select: {
                      id: true,
                      name: true,
                      unit: true,
                    },
                  },
                },
              },
            },
          });

    const stockOutsPromise =
      activityType === "RESERVATION" ||
      activityType === "STOCK_IN"
        ? Promise.resolve([])
        : prisma.stockOut.findMany({
            where: {
              customerId: id,
              type: "CUSTOMER",
            },
            select: {
              delivery: deliveryAuth.response
                ? false
                : {
                    select: {
                      referenceNumber: true,
                      status: true,
                      pickedUpAt: true,
                      deliveredAt: true,
                    },
                  },
              id: true,
              referenceNumber: true,
              type: true,
              status: true,
              date: true,
              note: true,
              createdAt: true,
              items: {
                select: {
                  id: true,
                  productId: true,
                  quantity: true,
                  note: true,
                  product: {
                    select: {
                      id: true,
                      name: true,
                      unit: true,
                    },
                  },
                },
              },
            },
          });

    const [stockIns, stockOuts] = await Promise.all([
      stockInsPromise,
      stockOutsPromise,
    ]);

    // ==========================================
    // FORMAT STOCK IN HISTORY
    // ==========================================

    const stockInHistory = stockIns.map((record) => ({
      id: record.id,
      activityType: "STOCK_IN",
      referenceNumber: record.referenceNumber,
      stockType: record.type,
      status: record.status,
      date: record.date,
      note: record.note,
      createdAt: record.createdAt,
      items: record.items.map((item) => ({
        id: item.id,
        productId: item.productId,
        productName: item.product.name,
        unit: item.product.unit,
        quantity: item.receivedQuantity,
        expectedQuantity: item.expectedQuantity,
        note: item.note,
      })),
      totalItems: record.items.length,
      totalQuantity: record.items.reduce(
        (total, item) => total + item.receivedQuantity,
        0
      ),
    }));

    // ==========================================
    // FORMAT STOCK OUT HISTORY
    // ==========================================

    const stockOutHistory = stockOuts.map((record) => ({
      id: record.id,
      activityType: "STOCK_OUT",
      delivery: record.delivery,
      referenceNumber: record.referenceNumber,
      stockType: record.type,
      status: record.status,
      date: record.date,
      note: record.note,
      createdAt: record.createdAt,
      items: record.items.map((item) => ({
        id: item.id,
        productId: item.productId,
        productName: item.product.name,
        unit: item.product.unit,
        quantity: item.quantity,
        note: item.note,
      })),
      totalItems: record.items.length,
      totalQuantity: record.items.reduce(
        (total, item) => total + item.quantity,
        0
      ),
    }));

    // ==========================================
    // COMBINE AND PAGINATE HISTORY
    // ==========================================

    const allHistory = [
      ...stockInHistory,
      ...stockOutHistory,
      ...reservationHistory,
    ].sort(
      (a, b) =>
        b.date.getTime() - a.date.getTime() ||
        b.id.localeCompare(a.id)
    );

    const total = allHistory.length;
    const skip = (page - 1) * limit;
    const history = allHistory.slice(skip, skip + limit);

    // ==========================================
    // INDEPENDENT CUSTOMER QUANTITY SUMMARY
    // ==========================================
    // These queries intentionally ignore:
    // - Activity History type filter
    // - Activity History pagination
    //
    // Stock Out uses its own Stock Out date.
    // Customer Return uses its own Return date.

    const [summaryStockIns, summaryStockOuts] = await Promise.all([
      prisma.stockIn.findMany({
        where: {
          customerId: id,
          type: "CUSTOMER_RETURN",
          ...summaryDateFilter,
        },
        select: {
          items: {
            select: {
              receivedQuantity: true,
            },
          },
        },
      }),

      prisma.stockOut.findMany({
        where: {
          customerId: id,
          type: "CUSTOMER",
          ...summaryDateFilter,
        },
        select: {
          items: {
            select: {
              quantity: true,
            },
          },
        },
      }),
    ]);

    const totalReturnedQuantity = summaryStockIns.reduce(
      (total, record) =>
        total +
        record.items.reduce(
          (itemTotal, item) => itemTotal + item.receivedQuantity,
          0
        ),
      0
    );

    const totalStockOutQuantity = summaryStockOuts.reduce(
      (total, record) =>
        total +
        record.items.reduce(
          (itemTotal, item) => itemTotal + item.quantity,
          0
        ),
      0
    );

    const totalStockInRecords = summaryStockIns.length;
    const totalStockOutRecords = summaryStockOuts.length;

    // ==========================================
    // RESPONSE
    // ==========================================

    return NextResponse.json({
      success: true,
      message: "Customer history retrieved successfully.",
      data: {
        customer,
        summary: {
          totalActivities: total,
          totalStockInRecords,
          totalStockOutRecords,
          totalReturnedQuantity,
          totalStockOutQuantity,
          netQuantity:
            totalStockOutQuantity - totalReturnedQuantity,
        },
        history,
      },
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("CUSTOMER HISTORY ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to retrieve customer history.",
      },
      { status: 500 }
    );
  }
}
