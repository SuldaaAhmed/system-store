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
    const auth = await requirePermission(
      request,
      "delivery_staff.read"
    );

    if (auth.response || !auth.user) {
      return auth.response;
    }

    const { id } = await context.params;

    const staff = await prisma.deliveryStaff.findUnique({
      where: { id },
      include: {
        deliveries: {
          include: {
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
          orderBy: {
            pickedUpAt: "desc",
          },
        },
        _count: {
          select: {
            deliveries: true,
          },
        },
      },
    });

    if (!staff) {
      return NextResponse.json(
        {
          success: false,
          message: "Delivery staff not found.",
        },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Delivery staff retrieved successfully.",
      data: staff,
    });
  } catch (error) {
    console.error("GET DELIVERY STAFF BY ID ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to retrieve delivery staff.",
      },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: NextRequest,
  context: RouteContext
) {
  try {
    const auth = await requirePermission(
      request,
      "delivery_staff.update"
    );

    if (auth.response || !auth.user) {
      return auth.response;
    }

    const { id } = await context.params;
    const body = await request.json();

    const existing = await prisma.deliveryStaff.findUnique({
      where: { id },
    });

    if (!existing) {
      return NextResponse.json(
        {
          success: false,
          message: "Delivery staff not found.",
        },
        { status: 404 }
      );
    }

    const data: {
      fullName?: string;
      phone?: string;
      status?: "ACTIVE" | "INACTIVE";
    } = {};

    if (body.fullName !== undefined) {
      if (
        typeof body.fullName !== "string" ||
        !body.fullName.trim()
      ) {
        return NextResponse.json(
          {
            success: false,
            message: "Valid full name is required.",
          },
          { status: 400 }
        );
      }

      data.fullName = body.fullName.trim();
    }

    if (body.phone !== undefined) {
      if (
        typeof body.phone !== "string" ||
        !body.phone.trim()
      ) {
        return NextResponse.json(
          {
            success: false,
            message: "Valid phone number is required.",
          },
          { status: 400 }
        );
      }

      data.phone = body.phone.trim();
    }

    if (body.status !== undefined) {
      if (
        body.status !== "ACTIVE" &&
        body.status !== "INACTIVE"
      ) {
        return NextResponse.json(
          {
            success: false,
            message: "Status must be ACTIVE or INACTIVE.",
          },
          { status: 400 }
        );
      }

      data.status = body.status;
    }

    if (Object.keys(data).length === 0) {
      return NextResponse.json(
        {
          success: false,
          message: "No valid fields provided for update.",
        },
        { status: 400 }
      );
    }

    const updated = await prisma.$transaction(async (tx) => {
      const result = await tx.deliveryStaff.update({
        where: { id },
        data,
      });

      await tx.activityLog.create({
        data: {
          userId: auth.user!.id,
          action: "UPDATE",
          module: "DELIVERY_STAFF",
          description: `Updated delivery staff: ${result.fullName}.`,
          referenceId: id,
          oldData: JSON.parse(JSON.stringify(existing)),
          newData: JSON.parse(JSON.stringify(result)),
        },
      });

      return result;
    });

    return NextResponse.json({
      success: true,
      message: "Delivery staff updated successfully.",
      data: updated,
    });
  } catch (error) {
    console.error("UPDATE DELIVERY STAFF ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to update delivery staff.",
      },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  context: RouteContext
) {
  try {
    const auth = await requirePermission(
      request,
      "delivery_staff.delete"
    );

    if (auth.response || !auth.user) {
      return auth.response;
    }

    const { id } = await context.params;

    const existing = await prisma.deliveryStaff.findUnique({
      where: { id },
    });

    if (!existing) {
      return NextResponse.json(
        {
          success: false,
          message: "Delivery staff not found.",
        },
        { status: 404 }
      );
    }

    if (existing.status === "INACTIVE") {
      return NextResponse.json(
        {
          success: false,
          message: "Delivery staff is already inactive.",
        },
        { status: 400 }
      );
    }

    const updated = await prisma.$transaction(async (tx) => {
      const result = await tx.deliveryStaff.update({
        where: { id },
        data: {
          status: "INACTIVE",
        },
      });

      await tx.activityLog.create({
        data: {
          userId: auth.user!.id,
          action: "STATUS_CHANGE",
          module: "DELIVERY_STAFF",
          description:
            `Deactivated delivery staff: ${existing.fullName}.`,
          referenceId: id,
          oldData: {
            status: existing.status,
          },
          newData: {
            status: "INACTIVE",
          },
        },
      });

      return result;
    });

    return NextResponse.json({
      success: true,
      message: "Delivery staff deactivated successfully.",
      data: updated,
    });
  } catch (error) {
    console.error("DEACTIVATE DELIVERY STAFF ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to deactivate delivery staff.",
      },
      { status: 500 }
    );
  }
}