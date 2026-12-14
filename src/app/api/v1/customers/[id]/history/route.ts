import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permission-guard";

// ==========================================
// ROUTE PARAMS
// ==========================================

type RouteContext = {
  params: Promise<{ id: string }>;
};

// ==========================================
// GET CUSTOMER ACTIVITY HISTORY
// ==========================================

export async function GET(
  request: NextRequest,
  { params }: RouteContext
) {
  try {
    // Check permission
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

    // Query parameters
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

    if (
      activityType &&
      !["ALL", "STOCK_IN", "STOCK_OUT", "RESERVATION"].includes(activityType)
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Type must be ALL, STOCK_IN or STOCK_OUT.",
        },
        { status: 400 }
      );
    }

    // Check customer exists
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

    const reservationsAuth = await requirePermission(request, "reservations.read");
    const deliveryAuth = await requirePermission(request, "deliveries.read");
    if (activityType === "RESERVATION" && reservationsAuth.response) return reservationsAuth.response;
    const reservations = reservationsAuth.response || activityType === "STOCK_IN" || activityType === "STOCK_OUT"
      ? [] : await prisma.reservation.findMany({
          where: { customerId: id },
          include: { items: { include: { product: { select: { name: true, unit: true } } } } },
        });
    const reservationHistory = reservations.map(row => ({
      id: row.id, activityType: "RESERVATION", referenceNumber: row.referenceNumber,
      date: row.reservedAt, createdAt: row.createdAt, note: row.note,
      status: row.status === "ACTIVE" && row.expiresAt && row.expiresAt <= new Date() ? "EXPIRED" : row.status,
      items: row.items.map(i => ({ productId: i.productId, productName: i.product.name, unit: i.product.unit, quantity: i.quantity })),
      totalQuantity: row.items.reduce((n, i) => n + i.quantity, 0), totalItems: row.items.length,
    }));

    // Get Stock In customer returns
    const stockInsPromise =
      activityType === "RESERVATION" || activityType === "STOCK_OUT"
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

    // Get Stock Out customer records
    const stockOutsPromise =
      activityType === "RESERVATION" || activityType === "STOCK_IN"
        ? Promise.resolve([])
        : prisma.stockOut.findMany({
            where: {
              customerId: id,
              type: "CUSTOMER",
            },
            select: {
              delivery: deliveryAuth.response ? false : { select: { referenceNumber: true, status: true, pickedUpAt: true, deliveredAt: true } },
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

    // Format Stock In history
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

    // Format Stock Out history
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

    // Combine both histories
    const allHistory = [
      ...stockInHistory,
      ...stockOutHistory,
      ...reservationHistory,
    ].sort(
      (a, b) => b.date.getTime() - a.date.getTime() || b.id.localeCompare(a.id)
    );

    // Pagination after combining records
    const total = allHistory.length;
    const skip = (page - 1) * limit;

    const history = allHistory.slice(skip, skip + limit);

    // Summary
    const totalStockInRecords = stockInHistory.length;
    const totalStockOutRecords = stockOutHistory.length;

    const totalReturnedQuantity = stockInHistory.reduce(
      (total, record) => total + record.totalQuantity,
      0
    );

    const totalStockOutQuantity = stockOutHistory.reduce(
      (total, record) => total + record.totalQuantity,
      0
    );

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