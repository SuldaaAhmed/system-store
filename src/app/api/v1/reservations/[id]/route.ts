import { flagShortages } from "@/services/reservation-shortages";
import { activeHold } from "@/services/stock-calculation.service";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permission-guard";
import { Prisma } from "@prisma/client";

type RouteContext = {
  params: Promise<{ id: string }>;
};

const reservationInclude = {
  customer: true,
  createdBy: {
    select: {
      id: true,
      name: true,
      username: true,
    },
  },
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
};

export async function GET(
  request: NextRequest,
  { params }: RouteContext
) {
  try {
    const auth = await requirePermission(request, "reservations.read");

    if (auth.response) return auth.response;

    const { id } = await params;

    const reservation = await prisma.reservation.findUnique({
      where: { id },
      include: reservationInclude,
    });

    if (!reservation) {
      return NextResponse.json(
        { success: false, message: "Reservation not found." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      data: { ...(await flagShortages([reservation]))[0],
        stockOutId: reservation.status === "COMPLETED" ? ((await prisma.activityLog.findFirst({
          where: { module:"RESERVATION", referenceId:id, newData:{ path:["stockOutId"], string_starts_with:""} },
          orderBy:{createdAt:"desc"}
        }))?.newData as {stockOutId?:string}|null)?.stockOutId : undefined
      },
    });
  } catch (error) {
    console.error("GET RESERVATION ERROR:", error);

    return NextResponse.json(
      { success: false, message: "Failed to fetch reservation." },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: RouteContext
) {
  try {
    const auth = await requirePermission(request, "reservations.update");

    if (auth.response) return auth.response;

    const { id } = await params;
    const body = await request.json();

    const hasNote = Object.prototype.hasOwnProperty.call(body, "note");
    const hasExpiresAt = Object.prototype.hasOwnProperty.call(
      body,
      "expiresAt"
    );
    const hasItems = Object.prototype.hasOwnProperty.call(body, "items");

    if (!hasNote && !hasExpiresAt && !hasItems && !body.customerId) {
      return NextResponse.json(
        {
          success: false,
          message: "Provide at least one field to update.",
        },
        { status: 400 }
      );
    }

    if (
      hasNote &&
      body.note !== null &&
      typeof body.note !== "string"
    ) {
      return NextResponse.json(
        { success: false, message: "Note must be a string or null." },
        { status: 400 }
      );
    }

    let expiresAt: Date | null | undefined;

    if (hasExpiresAt) {
      if (body.expiresAt === null || body.expiresAt === "") {
        expiresAt = null;
      } else {
        expiresAt = new Date(body.expiresAt);

        if (Number.isNaN(expiresAt.getTime())) {
          return NextResponse.json(
            { success: false, message: "Invalid expiration date." },
            { status: 400 }
          );
        }
      }
    }

    if (hasItems) {
      if (!Array.isArray(body.items) || body.items.length === 0) {
        return NextResponse.json(
          {
            success: false,
            message: "At least one reservation item is required.",
          },
          { status: 400 }
        );
      }

      const productIds = body.items.map((item: any) => item.productId);

      if (
        productIds.some(
          (productId: unknown) =>
            typeof productId !== "string" || !productId.trim()
        )
      ) {
        return NextResponse.json(
          { success: false, message: "Every item needs a valid productId." },
          { status: 400 }
        );
      }

      if (new Set(productIds).size !== productIds.length) {
        return NextResponse.json(
          {
            success: false,
            message: "Duplicate products are not allowed.",
          },
          { status: 400 }
        );
      }

      for (const item of body.items) {
        if (
          !Number.isInteger(item.quantity) ||
          item.quantity <= 0
        ) {
          return NextResponse.json(
            {
              success: false,
              message: "Every item quantity must be a positive integer.",
            },
            { status: 400 }
          );
        }

        if (
          item.note !== undefined &&
          item.note !== null &&
          typeof item.note !== "string"
        ) {
          return NextResponse.json(
            {
              success: false,
              message: "Item note must be a string or null.",
            },
            { status: 400 }
          );
        }
      }
    }

    const result = await prisma.$transaction(
      async (tx) => {
        const existing = await tx.reservation.findUnique({
          where: { id },
          include: {
            items: true,
          },
        });

        if (!existing) {
          throw new Error("RESERVATION_NOT_FOUND");
        }

        if (body.updatedAt !== undefined && existing.updatedAt.toISOString() !== body.updatedAt) throw new Error("STALE");
        if (existing.status !== "ACTIVE") {
          throw new Error("RESERVATION_NOT_ACTIVE");
        }

        if (existing.expiresAt && existing.expiresAt <= new Date()) {
          throw new Error("RESERVATION_NOT_ACTIVE");
        }
        if (expiresAt && (expiresAt <= new Date() || expiresAt <= existing.reservedAt)) {
          return null;
        }
        const updateData: Prisma.ReservationUpdateInput = {};

        if (body.customerId !== undefined && body.customerId !== existing.customerId) {
          if (typeof body.customerId !== "string" || !body.updatedAt || !await tx.customer.findFirst({
            where: {id:body.customerId, status:"ACTIVE"}
          })) throw new Error("STALE");
          updateData.customer = {connect:{id:body.customerId}};
        }
        if (hasNote) {
          updateData.note = body.note?.trim() || null;
        }

        if (hasExpiresAt) {
          updateData.expiresAt = expiresAt;
        }

        if (hasItems) {
          const requestedItems = body.items as {
            productId: string;
            quantity: number;
            note?: string | null;
          }[];

          const requestedProductIds = requestedItems.map(
            (item) => item.productId
          );

          const products = await tx.product.findMany({
            where: {
              id: { in: requestedProductIds },
              status: "ACTIVE",
            },
            include: {
              inventory: true,
            },
          });

          if (products.length !== requestedProductIds.length) {
            throw new Error("INVALID_OR_INACTIVE_PRODUCT");
          }

          const otherReservations = await tx.reservationItem.groupBy({
            by: ["productId"],
            where: {
              productId: { in: requestedProductIds },
              reservationId: { not: id },
              reservation: activeHold(),
            },
            _sum: {
              quantity: true,
            },
          });

          const reservedByOthers = new Map(
            otherReservations.map((item) => [
              item.productId,
              item._sum.quantity ?? 0,
            ])
          );

          for (const item of requestedItems) {
            const product = products.find(
              (p) => p.id === item.productId
            );

            if (!product || !product.inventory) {
              throw new Error("PRODUCT_INVENTORY_NOT_FOUND");
            }

            const currentStock = product.inventory.currentQuantity;
            const reservedElsewhere =
              reservedByOthers.get(item.productId) ?? 0;

            const availableStock = currentStock - reservedElsewhere;

            if (item.quantity > availableStock) {
              throw new Error(
                `INSUFFICIENT_STOCK:${product.name}: Available ${Math.max(
                  availableStock,
                  0
                )}`
              );
            }
          }

          await tx.reservationItem.deleteMany({
            where: { reservationId: id },
          });

          await tx.reservationItem.createMany({
            data: requestedItems.map((item) => ({
              reservationId: id,
              productId: item.productId,
              quantity: item.quantity,

            })),
          });
        }

        const updated = await tx.reservation.update({
          where: { id },
          data: { ...updateData, updatedAt:new Date(Math.max(Date.now(),existing.updatedAt.getTime()+1)) },
          include: reservationInclude,
        });

        await tx.activityLog.create({
          data: {
            userId: auth.user!.id,
            action: "UPDATE",
            module: "RESERVATION",
            description: `Updated reservation ${existing.referenceNumber}. ${typeof body.reason === "string" ? body.reason.slice(0,500) : ""}`,
            referenceType: "RESERVATION",
            referenceId: id,
            oldData: JSON.parse(JSON.stringify(existing)),
            newData: JSON.parse(JSON.stringify(updated)),
          },
        });

        return updated;
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      }
    );

    if (!result) return NextResponse.json({ success: false, message: "Invalid expiry date." }, { status: 400 });
    return NextResponse.json({
      success: true,
      message: "Reservation updated successfully.",
      data: result,
    });
  } catch (error) {
    if (error instanceof Error && (error.message === "STALE" || ("code" in error && error.code === "P2034")))
      return NextResponse.json({success:false,message:"Check the customer and reload this reservation."},{status:409});
    console.error("PATCH RESERVATION ERROR:", error);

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
            message: "Only active reservations can be updated.",
          },
          { status: 409 }
        );
      }

      if (error.message === "INVALID_OR_INACTIVE_PRODUCT") {
        return NextResponse.json(
          {
            success: false,
            message: "One or more products do not exist or are inactive.",
          },
          { status: 400 }
        );
      }

      if (error.message === "PRODUCT_INVENTORY_NOT_FOUND") {
        return NextResponse.json(
          {
            success: false,
            message: "Inventory record not found for a selected product.",
          },
          { status: 404 }
        );
      }

      if (error.message.startsWith("INSUFFICIENT_STOCK:")) {
        return NextResponse.json(
          {
            success: false,
            message: error.message.replace("INSUFFICIENT_STOCK:", ""),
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
          message: "Stock changed during the update. Please try again.",
        },
        { status: 409 }
      );
    }

    return NextResponse.json(
      { success: false, message: "Failed to update reservation." },
      { status: 500 }
    );
  }
}