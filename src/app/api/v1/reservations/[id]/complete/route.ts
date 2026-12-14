import { z } from "zod";
import { flagShortages } from "@/services/reservation-shortages";
import { NextRequest, NextResponse } from "next/server";
import { generateReferenceNumber } from "@/lib/reference-number";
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
    const auth = await requirePermission(request, "reservations.update");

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
                product: {
                  include: {
                    inventory: true,
                  },
                },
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

        if (
          reservation.expiresAt &&
          reservation.expiresAt <= new Date()
        ) {
          throw new Error("RESERVATION_EXPIRED");
        }

        if (reservation.items.length === 0) {
          throw new Error("RESERVATION_HAS_NO_ITEMS");
        }

        if (reservation.customer.status !== "ACTIVE") {
          throw new Error("CUSTOMER_INACTIVE");
        }

        const [checked] = await flagShortages([reservation], tx);
        if (checked.shortages.length) throw new Error("RESERVATION_SHORTAGE");

        const stockOutDate = new Date();

        // Hubi in alaab kasta ay weli ku jirto inventory-ga.
        for (const item of reservation.items) {
          if (!item.product.inventory) {
            throw new Error(
              `INVENTORY_NOT_FOUND:${item.product.name}`
            );
          }

          if (
            item.product.inventory.currentQuantity < item.quantity
          ) {
            throw new Error(
              `INSUFFICIENT_STOCK:${item.product.name}`
            );
          }
        }

        // Samee Stock Out-ka ku xiran customer-ka.
        const stockOutReference = await generateReferenceNumber("STOCK_OUT", tx);
        const stockOut = await tx.stockOut.create({
          data: {
            referenceNumber: stockOutReference,
            type: "CUSTOMER",
            customerId: reservation.customerId,
            date: stockOutDate,
            recordedById: auth.user!.id,
            note: `Completed from reservation ${reservation.referenceNumber}`,
            items: {
              create: reservation.items.map((item) => ({
                productId: item.productId,
                quantity: item.quantity,
                note: `Reservation ${reservation.referenceNumber}`,
              })),
            },
          },
          include: {
            items: {
              include: {
                product: true,
              },
            },
            customer: true,
          },
        });

        // Ka jar inventory-ga, samee StockMovement.
        for (const item of reservation.items) {
          const stockBefore =
            item.product.inventory!.currentQuantity;

          const stockAfter = stockBefore - item.quantity;

          const inventoryUpdate = await tx.inventory.updateMany({
            where: { warehouseId: "default-warehouse",
              productId: item.productId,
              currentQuantity: {
                gte: item.quantity,
              },
            },
            data: {
              currentQuantity: {
                decrement: item.quantity,
              },
            },
          });

          if (inventoryUpdate.count !== 1) {
            throw new Error(
              `INSUFFICIENT_STOCK:${item.product.name}`
            );
          }

          await tx.stockMovement.create({
            data: {
              productId: item.productId,
              movementType: "STOCK_OUT",
              direction: "OUT",
              quantity: item.quantity,
              stockBefore,
              stockAfter,
              referenceType: "STOCK_OUT",
              referenceId: stockOut.id,
              performedById: auth.user!.id,
              performedAt: stockOutDate,
              note: `Completed reservation ${reservation.referenceNumber}`,
            },
          });
        }

        // Reservation-ka u beddel COMPLETED.
        const updatedReservation = await tx.reservation.update({
          where: { id },
          data: {
            status: "COMPLETED",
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
            action: "STATUS_CHANGE",
            module: "RESERVATION",
            description: `Completed reservation ${reservation.referenceNumber} and created Stock Out ${stockOut.referenceNumber}.`,
            referenceType: "RESERVATION",
            referenceId: reservation.id,
            oldData: {
              status: reservation.status,
            },
            newData: {
              decisionNote: decision.data.note || null,
              status: "COMPLETED",
              stockOutId: stockOut.id,
              stockOutReference: stockOut.referenceNumber,
            },
          },
        });

        return {
          reservation: updatedReservation,
          stockOut,
        };
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      }
    );

    return NextResponse.json({
      success: true,
      message: "Reservation completed and Stock Out created successfully.",
      data: result,
    });
  } catch (error) {
    console.error("COMPLETE RESERVATION ERROR:", error);

    if (error instanceof Error) {
      if (error.message === "RESERVATION_NOT_FOUND") {
        return NextResponse.json(
          { success: false, message: "Reservation not found." },
          { status: 404 }
        );
      }

      if (error.message === "RESERVATION_NOT_ACTIVE") {
        return NextResponse.json(
          {
            success: false,
            message: "Only active reservations can be completed.",
          },
          { status: 409 }
        );
      }

      if (error.message === "RESERVATION_EXPIRED") {
        return NextResponse.json(
          {
            success: false,
            message: "This reservation has expired.",
          },
          { status: 409 }
        );
      }

      if (error.message === "RESERVATION_HAS_NO_ITEMS") {
        return NextResponse.json(
          {
            success: false,
            message: "This reservation has no products.",
          },
          { status: 400 }
        );
      }

      if (error.message === "CUSTOMER_INACTIVE") {
        return NextResponse.json(
          {
            success: false,
            message: "The reservation customer is inactive.",
          },
          { status: 409 }
        );
      }

      if (error.message.startsWith("INVENTORY_NOT_FOUND:")) {
        return NextResponse.json(
          {
            success: false,
            message: error.message.replace("INVENTORY_NOT_FOUND:", ""),
          },
          { status: 404 }
        );
      }

      if (error.message === "RESERVATION_SHORTAGE") {
        return NextResponse.json({ success: false, message: "Stock cannot cover all active reservations. Restore stock or resolve the affected reservations first." }, { status: 409 });
      }

      if (error.message.startsWith("INSUFFICIENT_STOCK:")) {
        return NextResponse.json(
          {
            success: false,
            message: `Insufficient stock for ${error.message.replace(
              "INSUFFICIENT_STOCK:",
              ""
            )}.`,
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
          message: "Stock changed during completion. Please try again.",
        },
        { status: 409 }
      );
    }

    return NextResponse.json(
      {
        success: false,
        message: "Failed to complete reservation.",
      },
      { status: 500 }
    );
  }
}