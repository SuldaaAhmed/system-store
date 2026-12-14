import { z } from "zod";
import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permission-guard";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function PATCH(
  request: NextRequest,
  { params }: RouteContext
) {
  try {
    const auth = await requirePermission(request, "reservations.cancel");

    if (auth.response) return auth.response;

    const body = await request.text();
    const decision = z.object({ note: z.string().trim().max(500).optional() })
      .safeParse(body ? await new Response(body).json().catch(() => null) : {});
    if (!decision.success) {
      return NextResponse.json({ success: false, message: "Invalid reservation decision note." }, { status: 400 });
    }
    const { id } = await params;

    const result = await prisma.$transaction(
      async (tx) => {
        const reservation = await tx.reservation.findUnique({
          where: { id },
          include: {
            customer: true,
            items: {
              include: {
                product: true,
              },
            },
          },
        });

        if (!reservation) {
          throw new Error("RESERVATION_NOT_FOUND");
        }

        if (reservation.status !== "ACTIVE") {
          throw new Error("RESERVATION_NOT_ACTIVE");
        }

        const updatedReservation = await tx.reservation.update({
          where: { id },
          data: {
            status: "CANCELLED",
          },
          include: {
            customer: true,
            items: {
              include: {
                product: true,
              },
            },
          },
        });

        await tx.activityLog.create({
          data: {
            userId: auth.user!.id,
            action: "CANCEL",
            module: "RESERVATION",
            description: `Cancelled reservation ${reservation.referenceNumber}.`,
            referenceType: "RESERVATION",
            referenceId: reservation.id,
            oldData: {
              status: reservation.status,
            },
            newData: {
              decisionNote: decision.data.note || null,
              status: "CANCELLED",
            },
          },
        });

        return updatedReservation;
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      }
    );

    return NextResponse.json({
      success: true,
      message: "Reservation cancelled successfully. Reserved stock is now available again.",
      data: result,
    });
  } catch (error) {
    console.error("CANCEL RESERVATION ERROR:", error);

    if (error instanceof Error) {
      if (error.message === "RESERVATION_NOT_FOUND") {
        return NextResponse.json(
          {
            success: false,
            message: "Reservation not found.",
          },
          { status: 404 }
        );
      }

      if (error.message === "RESERVATION_NOT_ACTIVE") {
        return NextResponse.json(
          {
            success: false,
            message: "Only active reservations can be cancelled.",
          },
          { status: 409 }
        );
      }
    }

    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2034"
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Reservation changed during cancellation. Please try again.",
        },
        { status: 409 }
      );
    }

    return NextResponse.json(
      {
        success: false,
        message: "Failed to cancel reservation.",
      },
      { status: 500 }
    );
  }
}