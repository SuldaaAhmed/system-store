import { requireDraftInvoice } from "@/services/invoice-group";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permission-guard";
import { DeliveryStatus } from "@prisma/client";

type RouteContext = {
  params: Promise<{
    id: string;
  }>;
};

const validStatuses = [
  DeliveryStatus.ON_DELIVERY,
  DeliveryStatus.DELIVERED,
  DeliveryStatus.NOT_DELIVERED,
] as const;

export async function PATCH(
  request: NextRequest,
  context: RouteContext
) {
  try {
    const auth = await requirePermission(request, "deliveries.update_status");

    if (auth.response || !auth.user) {
      return auth.response;
    }

    const { id } = await context.params;
    const body = await request.json();

    const { status, note } = body;

    if (
      typeof status !== "string" ||
      !validStatuses.includes(status as (typeof validStatuses)[number])
    ) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Status must be ON_DELIVERY, DELIVERED or NOT_DELIVERED.",
        },
        { status: 400 }
      );
    }

    const deliveryStatus = status as DeliveryStatus;

    if (
      note !== undefined &&
      note !== null &&
      typeof note !== "string"
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Note must be a string.",
        },
        { status: 400 }
      );
    }

    const existing = await prisma.delivery.findUnique({
      where: { id },
      include: {
        deliveryStaff: true,
        stockOut: true,
      },
    });

    if (!existing) {
      return NextResponse.json(
        {
          success: false,
          message: "Delivery record not found.",
        },
        { status: 404 }
      );
    }

    if (existing.status === status) {
      return NextResponse.json(
        {
          success: false,
          message: `Delivery is already ${status}.`,
        },
        { status: 400 }
      );
    }

    const updated = await prisma.$transaction(async (tx) => {
      await requireDraftInvoice(tx, id);
      const result = await tx.delivery.update({
        where: { id },
        data: {
          status: deliveryStatus,
          deliveredAt:
            deliveryStatus === DeliveryStatus.DELIVERED
              ? new Date()
              : null,
        },
        include: {
          deliveryStaff: true,
          stockOut: {
            include: {
              customer: true,
              items: {
                include: {
                  product: true,
                },
              },
            },
          },
        },
      });

      await tx.activityLog.create({
        data: {
          userId: auth.user!.id,
          action: "STATUS_CHANGE",
          module: "DELIVERIES",
          description:
            `Delivery ${existing.referenceNumber} status changed ` +
            `from ${existing.status} to ${status}.`,
          referenceType: "STOCK_OUT",
          referenceId: existing.stockOutId,
          oldData: {
            status: existing.status,
            deliveredAt: existing.deliveredAt,
          },
          newData: {
            status: result.status,
            deliveredAt: result.deliveredAt,
            ...(note?.trim() ? { note: note.trim() } : {}),
          },
        },
      });

      const users = await tx.user.findMany({
        where: {
          status: "ACTIVE",
          role: {
            is: {
              status: "ACTIVE",
              permissions: {
                some: {
                  permission: {
                    is: {
                      key: "deliveries.read",
                    },
                  },
                },
              },
            },
          },
        },
        select: {
          id: true,
        },
      });

      if (users.length > 0) {
        await tx.notification.createMany({
          data: users.map((user) => ({
            userId: user.id,
            type: "DELIVERY",
            title: "Delivery Status Updated",
            message:
              `Delivery ${existing.referenceNumber} status changed ` +
              `to ${status}.`,
            referenceType: "STOCK_OUT",
            referenceId: existing.stockOutId,
          })),
        });
      }

      return result;
    });

    return NextResponse.json({
      success: true,
      message: "Delivery status updated successfully.",
      data: updated,
    });
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("INVOICE_GROUP:")) return NextResponse.json({ success: false, message: error.message.slice(15) }, { status: 409 });
    console.error("UPDATE DELIVERY STATUS ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to update delivery status.",
      },
      { status: 500 }
    );
  }
}