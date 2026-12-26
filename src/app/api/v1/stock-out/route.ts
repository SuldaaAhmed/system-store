import type { Prisma, StockOutType } from "@prisma/client";
import { transferScope } from "@/modules/stock-out/transfer.service";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permission-guard";

export async function GET(request: NextRequest) {
  try {
    const auth = await requirePermission(request, "stock_out.read");

    if (auth.response || !auth.user) {
      return auth.response;
    }

    const { searchParams } = new URL(request.url);

    const search = searchParams.get("search")?.trim() || "";
    const type = searchParams.get("type");
    const status = searchParams.get("status");
    const customerId = searchParams.get("customerId");
    const deliveryStaffId = searchParams.get("deliveryStaffId");
    const startDate = searchParams.get("startDate");
    const endDate = searchParams.get("endDate");

    const page = Math.max(
      1,
      Number.parseInt(searchParams.get("page") || "1", 10) || 1
    );

    const limit = Math.min(
      100,
      Math.max(
        1,
        Number.parseInt(searchParams.get("limit") || "20", 10) || 20
      )
    );

    const validTypes = [
      "CUSTOMER",
      "CASH_CUSTOMER",
      "SAMPLE",
      "TRANSFER_OUT",
    ];

    if (type && !validTypes.includes(type)) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid stock out type.",
        },
        { status: 400 }
      );
    }

    if (status !== null && status !== "" && status !== "PARTIALLY_COMPLETED" && status !== "COMPLETED") {
      return NextResponse.json({ success: false, message: "Invalid Stock Out status." }, { status: 400 });
    }

    const where: Prisma.StockOutWhereInput = { AND: [{ OR: [{ transferStatus: null }, transferScope(auth.user)] }], ...(status ? { status } : {}) };

    if (type) {
      where.type = type as StockOutType;
    }

    if (customerId) {
      where.customerId = customerId;
    }

    if (deliveryStaffId) {
      where.delivery = {
        is: {
          deliveryStaffId,
        },
      };
    }

    if (startDate || endDate) {
      where.date = {};

      if (startDate) {
        const parsedStartDate = new Date(startDate);

        if (Number.isNaN(parsedStartDate.getTime())) {
          return NextResponse.json(
            { success: false, message: "Invalid startDate." },
            { status: 400 }
          );
        }

        where.date.gte = parsedStartDate;
      }

      if (endDate) {
        const parsedEndDate = new Date(endDate);

        if (Number.isNaN(parsedEndDate.getTime())) {
          return NextResponse.json(
            { success: false, message: "Invalid endDate." },
            { status: 400 }
          );
        }

        if (/^\d{4}-\d{2}-\d{2}$/.test(endDate)) parsedEndDate.setUTCHours(23, 59, 59, 999);
        where.date.lte = parsedEndDate;
      }
    }

    if (search) {
      where.OR = [
        { invoiceNumber: { contains: search, mode: "insensitive" } },
        {
          referenceNumber: {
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
          cashCustomerName: {
            contains: search,
            mode: "insensitive",
          },
        },
        {
          cashCustomerPhone: {
            contains: search,
            mode: "insensitive",
          },
        },
        {
          sampleTakenBy: {
            contains: search,
            mode: "insensitive",
          },
        },
        {
          sampleGivenTo: {
            contains: search,
            mode: "insensitive",
          },
        },
        {
          destinationStoreName: {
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
      ];
    }

    const [stockOuts, total] = await Promise.all([
      prisma.stockOut.findMany({
        where,
        include: {
          sales: { select: { id: true, name: true } },
          customer: {
            select: {
              id: true,
              fullName: true,
              phone: true,
              customerType: true,
            },
          },
          items: {
            include: {
              product: {
                select: {
                  id: true,
                  name: true,
                  unit: true,
                  inventory: {
                    select: {
                      currentQuantity: true,
                    },
                  },
                },
              },
            },
          },
          recordedBy: {
            select: {
              id: true,
              name: true,
              username: true,
            },
          },
          transferReceivedBy: {
            select: {
              id: true,
              name: true,
              username: true,
            },
          },
          delivery: {
            include: {
              deliveryStaff: {
                select: {
                  id: true,
                  fullName: true,
                  phone: true,
                  status: true,
                },
              },
            },
          },
        },
        orderBy: [{ date: "desc" }, { id: "desc" }],
        skip: (page - 1) * limit,
        take: limit,
      }),

      prisma.stockOut.count({ where }),
    ]);

    return NextResponse.json({
      success: true,
      message: "Stock out records retrieved successfully.",
      data: stockOuts,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("GET STOCK OUT ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to retrieve stock out records.",
      },
      { status: 500 }
    );
  }
}