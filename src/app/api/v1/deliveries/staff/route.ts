import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permission-guard";

export async function GET(request: NextRequest) {
  try {
    const auth = await requirePermission(request, "delivery_staff.read");

    if (auth.response || !auth.user) {
      return auth.response;
    }

    const { searchParams } = new URL(request.url);

    const search = searchParams.get("search")?.trim() || "";
    const status = searchParams.get("status");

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

    if (status && !["ACTIVE", "INACTIVE"].includes(status)) {
      return NextResponse.json(
        {
          success: false,
          message: "Status must be ACTIVE or INACTIVE.",
        },
        { status: 400 }
      );
    }

    const where: any = {};

    if (status) {
      where.status = status;
    }

    if (search) {
      where.OR = [
        {
          fullName: {
            contains: search,
            mode: "insensitive",
          },
        },
        {
          phone: {
            contains: search,
            mode: "insensitive",
          },
        },
      ];
    }

    const [staff, total] = await prisma.$transaction([
      prisma.deliveryStaff.findMany({
        where,
        include: {
          _count: {
            select: {
              deliveries: true,
            },
          },
        },
        orderBy: {
          createdAt: "desc",
        },
        skip: (page - 1) * limit,
        take: limit,
      }),

      prisma.deliveryStaff.count({ where }),
    ]);

    const counts = await prisma.delivery.groupBy({
      by: ["deliveryStaffId", "status"],
      where: { deliveryStaffId: { in: staff.map(({ id }) => id) } },
      _count: { _all: true },
    });

    return NextResponse.json({
      success: true,
      message: "Delivery staff retrieved successfully.",
      data: staff.map((person) => ({
        ...person,
        activeDeliveries: counts.find((row) => row.deliveryStaffId === person.id && row.status === "ON_DELIVERY")?._count._all ?? 0,
        totalDelivered: counts.find((row) => row.deliveryStaffId === person.id && row.status === "DELIVERED")?._count._all ?? 0,
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("GET DELIVERY STAFF ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to retrieve delivery staff.",
      },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requirePermission(request, "delivery_staff.create");

    if (auth.response || !auth.user) {
      return auth.response;
    }

    const body = await request.json();

    const fullName =
      typeof body.fullName === "string" ? body.fullName.trim() : "";

    const phone =
      typeof body.phone === "string" ? body.phone.trim() : "";

    if (!fullName || !phone) {
      return NextResponse.json(
        {
          success: false,
          message: "Full name and phone are required.",
        },
        { status: 400 }
      );
    }

    const staff = await prisma.$transaction(async (tx) => {
      const created = await tx.deliveryStaff.create({
        data: {
          fullName,
          phone,
          status: "ACTIVE",
        },
      });

      await tx.activityLog.create({
        data: {
          userId: auth.user!.id,
          action: "CREATE",
          module: "DELIVERY_STAFF",
          description: `Created delivery staff: ${fullName}.`,
          referenceId: created.id,
          newData: {
            fullName: created.fullName,
            phone: created.phone,
            status: created.status,
          },
        },
      });

      return created;
    });

    return NextResponse.json(
      {
        success: true,
        message: "Delivery staff created successfully.",
        data: staff,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("CREATE DELIVERY STAFF ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to create delivery staff.",
      },
      { status: 500 }
    );
  }
}