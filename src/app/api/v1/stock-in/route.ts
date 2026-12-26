import { transferScope } from "@/modules/stock-out/transfer.service";

import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permission-guard";

const STOCK_IN_TYPES = [
  "NEW_STOCK",
  "OPENING_BALANCE",
  "CUSTOMER_RETURN",
  "TRANSFER_IN",
] as const;

export async function GET(request: NextRequest) {
  try {
    // 1. Authentication and permission
    const auth = await requirePermission(
      request,
      "stock_in.read"
    );

    if (auth.response) {
      return auth.response;
    }

    // 2. Query parameters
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

    const search = searchParams.get("search")?.trim() || "";
    const type = searchParams.get("type");
    const customerId = searchParams.get("customerId");
    const receivedById = searchParams.get("receivedById");
    const from = searchParams.get("from");
    const to = searchParams.get("to");

    // 3. Validate Stock In type
    if (
      type &&
      !STOCK_IN_TYPES.includes(
        type as (typeof STOCK_IN_TYPES)[number]
      )
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid Stock In type.",
        },
        { status: 400 }
      );
    }

    // 4. Validate date filters
    const fromDate = from ? new Date(from) : undefined;
    const toDate = to ? new Date(to) : undefined;

    if (
      (from && Number.isNaN(fromDate?.getTime())) ||
      (to && Number.isNaN(toDate?.getTime()))
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid date filter.",
        },
        { status: 400 }
      );
    }

    if (fromDate && toDate && fromDate > toDate) {
      return NextResponse.json(
        {
          success: false,
          message: "From date cannot be after to date.",
        },
        { status: 400 }
      );
    }

    // Include the entire end date for YYYY-MM-DD values
    if (toDate && /^\d{4}-\d{2}-\d{2}$/.test(to || "")) {
      toDate.setHours(23, 59, 59, 999);
    }

    // 5. Build filters
    const where: Prisma.StockInWhereInput = {
      AND: [{ OR: [{ dispatchedTransferId: null }, { dispatchedTransfer: { is: transferScope(auth.user, true) } }] }],
      ...(type
        ? {
            type: type as (typeof STOCK_IN_TYPES)[number],
          }
        : {}),

      ...(customerId ? { customerId } : {}),

      ...(receivedById ? { receivedById } : {}),

      ...(search
        ? {
            OR: [
              { vehicleRegistration: { contains: search, mode: "insensitive" } },
              { driverName: { contains: search, mode: "insensitive" } },
              { driverPhone: { contains: search, mode: "insensitive" } },
              { contactPerson: { contains: search, mode: "insensitive" } },
              { phone: { contains: search, mode: "insensitive" } },
              { dispatchReference: { contains: search, mode: "insensitive" } },
              {
                referenceNumber: {
                  contains: search,
                  mode: "insensitive",
                },
              },
              {
                supplierName: {
                  contains: search,
                  mode: "insensitive",
                },
              },
              {
                invoiceNumber: {
                  contains: search,
                  mode: "insensitive",
                },
              },
              {
                supplierName: {
                  contains: search,
                  mode: "insensitive",
                },
              },
              {
                sourceStoreName: {
                  contains: search,
                  mode: "insensitive",
                },
              },
              {
                transferReference: {
                  contains: search,
                  mode: "insensitive",
                },
              },
              {
                customer: {
                  is: {
                    fullName: {
                      contains: search,
                      mode: "insensitive",
                    },
                  },
                },
              },
              {
                items: {
                  some: {
                    product: {
                      name: {
                        contains: search,
                        mode: "insensitive",
                      },
                    },
                  },
                },
              },
            ],
          }
        : {}),

      ...(fromDate || toDate
        ? {
            date: {
              ...(fromDate ? { gte: fromDate } : {}),
              ...(toDate ? { lte: toDate } : {}),
            },
          }
        : {}),
    };

    // 6. Fetch records and count
    const [stockIns, total] = await Promise.all([
      prisma.stockIn.findMany({
        where,
        include: {
          customer: {
            select: {
              id: true,
              fullName: true,
              phone: true,
              customerType: true,
            },
          },

          receivedBy: {
            select: {
              id: true,
              name: true,
              username: true,
            },
          },

          items: {
            include: {
              product: {
                select: {
                  id: true,
                  name: true,
                  unit: true,
                  minimumStock: true,
                },
              },
            },
          },
        },

        orderBy: {
          date: "desc",
        },

        skip: (page - 1) * limit,
        take: limit,
      }),

      prisma.stockIn.count({ where }),
    ]);

    // 7. Calculate summary
    const [summary, totalQuantity] = await Promise.all([
      prisma.stockIn.groupBy({
        by: ["type"],
        where,
        _count: {
          id: true,
        },
      }),

      prisma.stockInItem.aggregate({
        where: {
          stockIn: where,
        },
        _sum: {
          receivedQuantity: true,
        },
      }),
    ]);

    const countByType = (stockInType: string) =>
      summary.find((item) => item.type === stockInType)?._count.id ?? 0;

    // 8. Response
    return NextResponse.json(
      {
        success: true,
        message: "Stock In records retrieved successfully.",

        data: stockIns,

        summary: {
          totalRecords: total,

          totalReceivedQuantity:
            totalQuantity._sum.receivedQuantity ?? 0,

          newStock: countByType("NEW_STOCK"),

          openingBalance: countByType("OPENING_BALANCE"),

          customerReturn: countByType("CUSTOMER_RETURN"),

          transferIn: countByType("TRANSFER_IN"),
        },

        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
          hasNextPage: page * limit < total,
          hasPreviousPage: page > 1,
        },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("GET STOCK IN ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to retrieve Stock In records.",
      },
      { status: 500 }
    );
  }
}