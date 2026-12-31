import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permission-guard";

type RouteContext = {
  params: Promise<{
    id: string;
  }>;
};

export async function GET(
  request: NextRequest,
  context: RouteContext
) {
  try {
    const auth = await requirePermission(request, "deliveries.read");

    if (auth.response || !auth.user) {
      return auth.response;
    }

    const { id } = await context.params;

    const delivery = await prisma.delivery.findUnique({
      where: {
        id,
      },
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
            customer: true,
            items: {
              include: {
                product: {
                  include: {
                    category: true,
                    inventory: true,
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
    });

    if (!delivery) {
      return NextResponse.json(
        {
          success: false,
          message: "Delivery record not found.",
        },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Delivery record retrieved successfully.",
      data: delivery,
    });
  } catch (error) {
    console.error("GET DELIVERY BY ID ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to retrieve delivery record.",
      },
      { status: 500 }
    );
  }
}