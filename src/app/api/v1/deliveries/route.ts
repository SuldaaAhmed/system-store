import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permission-guard";

export async function GET(request: NextRequest) {
  try {
    const auth = await requirePermission(request, "deliveries.read");

    if (auth.response || !auth.user) {
      return auth.response;
    }

    const { searchParams } = new URL(request.url);

    const search = searchParams.get("search")?.trim() || "";
    const status = searchParams.get("status");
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

    const validStatuses = [
      "ON_DELIVERY",
      "DELIVERED",
      "NOT_DELIVERED",
    ];

    if (status && !validStatuses.includes(status)) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid delivery status.",
        },
        { status: 400 }
      );
    }

    const where: any = {};

    if (status) {
      where.status = status;
    }

    if (deliveryStaffId) {
      where.deliveryStaffId = deliveryStaffId;
    }

    if (startDate || endDate) {
      where.pickedUpAt = {};

      if (startDate) {
        const start = new Date(startDate);

        if (Number.isNaN(start.getTime())) {
          return NextResponse.json(
            {
              success: false,
              message: "Invalid startDate.",
            },
            { status: 400 }
          );
        }

        where.pickedUpAt.gte = start;
      }

      if (endDate) {
        const end = new Date(endDate);

        if (Number.isNaN(end.getTime())) {
          return NextResponse.json(
            {
              success: false,
              message: "Invalid endDate.",
            },
            { status: 400 }
          );
        }

        if (!endDate.includes("T")) end.setHours(23, 59, 59, 999);
        where.pickedUpAt.lte = end;
      }
    }

    if (search) {
      where.OR = [
        {
          deliveryStaff: {
            is: {
              fullName: {
                contains: search,
                mode: "insensitive",
              },
            },
          },
        },
        {
          deliveryStaff: {
            is: {
              phone: {
                contains: search,
                mode: "insensitive",
              },
            },
          },
        },
        {
          stockOut: {
            is: {
              referenceNumber: {
                contains: search,
                mode: "insensitive",
              },
            },
          },
        },
        {
          stockOut: {
            is: {
              customer: {
                is: {
                  fullName: {
                    contains: search,
                    mode: "insensitive",
                  },
                },
              },
            },
          },
        },
        {
          stockOut: {
            is: {
              cashCustomerName: {
                contains: search,
                mode: "insensitive",
              },
            },
          },
        },
        {
          stockOut: {
            is: {
              destinationStoreName: {
                contains: search,
                mode: "insensitive",
              },
            },
          },
        },
        {
          stockOut: {
            is: {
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
          },
        },
      ];
    }

    const [deliveries, total] = await prisma.$transaction([
      prisma.delivery.findMany({
        where,
        include: {
          invoiceGroup: { select: { readyAt: true, deliveries: { select: { pod: { select: { id: true } } } } } },
          invoiceOfficer: { select: { fullName: true } },
          pod: { select: { submittedAt: true } },
          deliveryStaff: {
            select: {
              id: true,
              fullName: true,
              phone: true,
              status: true,
            },
          },
          stockOut: {
            include: {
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
            },
          },
        },
        orderBy: {
          pickedUpAt: "desc",
        },
        skip: (page - 1) * limit,
        take: limit,
      }),

      prisma.delivery.count({ where }),
    ]);

    return NextResponse.json({
      success: true,
      message: "Deliveries retrieved successfully.",
      data: deliveries,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("GET DELIVERIES ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to retrieve delivery records.",
      },
      { status: 500 }
    );
  }
}
