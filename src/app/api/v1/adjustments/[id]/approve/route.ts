import { shortageSnapshot } from "@/services/reservation-shortages";
import { stockConflict } from "@/services/stock-request";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permission-guard";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function PATCH(
  request: NextRequest,
  context: RouteContext
) {
  try {
    const auth = await requirePermission(
      request,
      "adjustments.approve"
    );

    if (auth.response) return auth.response;

    const { id } = await context.params;

    const version = request.headers.get("If-Match");
    const result = await prisma.$transaction(async (tx) => {
      // 1. Hubi Adjustment-ka
      const existing = await tx.adjustment.findUnique({
        where: { id },
        include: {
          items: {
            include: {
              product: {
                select: {
                  id: true,
                  name: true,
                  status: true,
                },
              },
            },
          },
        },
      });

      if (!existing) {
        throw new Error("ADJUSTMENT_NOT_FOUND");
      }

      if (existing.status !== "DRAFT" || (version && version !== JSON.stringify(existing.updatedAt))) {
        throw new Error("ADJUSTMENT_ALREADY_PROCESSED");
      }

      if (existing.items.length === 0) {
        throw new Error("ADJUSTMENT_HAS_NO_ITEMS");
      }

      // 2. Hubi in dhammaan products-ku active yihiin
      for (const item of existing.items) {
        if (item.product.status !== "ACTIVE") {
          throw new Error("PRODUCT_INACTIVE");
        }
      }

      // 3. Ansixi Adjustment-ka hal mar oo keliya
      const approval = await tx.adjustment.updateMany({
        where: {
          id,
          status: "DRAFT",
        },
        data: {
          status: "APPROVED",
          approvedById: auth.user.id,
        },
      });

      if (approval.count === 0) {
        throw new Error("ADJUSTMENT_ALREADY_PROCESSED");
      }

      const movementResults = [];

      // 4. Beddel Inventory-ga oo samee StockMovement
      for (const item of existing.items) {
        let stockBefore: number;
        let stockAfter: number;

        if (existing.direction === "INCREASE") {
          // Kordhi stock-ga
          const inventory = await tx.inventory.upsert({
            where: {
              productId_warehouseId: { productId: item.productId, warehouseId: "default-warehouse" },
            },
            create: {
              productId: item.productId,
              currentQuantity: item.quantity,
            },
            update: {
              currentQuantity: {
                increment: item.quantity,
              },
            },
            select: {
              currentQuantity: true,
            },
          });

          stockAfter = inventory.currentQuantity;
          stockBefore = stockAfter - item.quantity;
        } else {
          // Dhimi stock-ga haddii uu ku filan yahay
          const deduction = await tx.inventory.updateMany({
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

          if (deduction.count === 0) {
            throw new Error(
              `INSUFFICIENT_STOCK:${item.product.name}`
            );
          }

          const inventory = await tx.inventory.findUnique({
            where: {
              productId_warehouseId: { productId: item.productId, warehouseId: "default-warehouse" },
            },
            select: {
              currentQuantity: true,
            },
          });

          if (!inventory) {
            throw new Error("INVENTORY_NOT_FOUND");
          }

          stockAfter = inventory.currentQuantity;
          stockBefore = stockAfter + item.quantity;
        }

        // 5. Diiwaangeli Stock Movement
        const movement = await tx.stockMovement.create({
          data: {
            productId: item.productId,
            movementType:
              existing.direction === "INCREASE"
                ? "ADJUSTMENT_IN"
                : "ADJUSTMENT_OUT",
            direction:
              existing.direction === "INCREASE" ? "IN" : "OUT",
            quantity: item.quantity,
            stockBefore,
            stockAfter,
            referenceType: "ADJUSTMENT",
            referenceId: existing.id,
            performedById: auth.user.id,
            performedAt: new Date(),
            note: item.note || existing.reason,
          },
        });

        movementResults.push(movement);
      }

      // 6. Diiwaangeli Activity Log
      await tx.activityLog.create({
        data: {
          userId: auth.user.id,
          action: "APPROVE",
          module: "ADJUSTMENT",
          description: `Approved stock adjustment ${existing.referenceNumber}`,
          referenceType: "ADJUSTMENT",
          referenceId: existing.id,
          oldData: {
            status: "DRAFT",
          },
          newData: {
            reservationShortages: await shortageSnapshot(existing.items.map(item => item.productId), tx),
            status: "APPROVED",
            direction: existing.direction,
            reason: existing.reason,
            movements: movementResults.map((movement) => ({
              productId: movement.productId,
              quantity: movement.quantity,
              stockBefore: movement.stockBefore,
              stockAfter: movement.stockAfter,
            })),
          },
          ipAddress:
            request.headers.get("x-forwarded-for") || null,
          userAgent:
            request.headers.get("user-agent") || null,
        },
      });

      // 7. Soo celi Adjustment-ka la ansixiyay
      return await tx.adjustment.findUnique({
        where: { id },
        include: {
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
          createdBy: {
            select: {
              id: true,
              name: true,
            },
          },
          approvedBy: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      });
    }, { isolationLevel: "Serializable" });

    return NextResponse.json({
      success: true,
      message: "Stock adjustment approved successfully.",
      data: result,
    });
  } catch (error) {
    const conflict = stockConflict(error);
    if (conflict) return conflict;
    if (error && typeof error === "object" && "code" in error && error.code === "P2025") {
      return NextResponse.json({ success: false, message: "Record changed. Reload before editing." }, { status: 409 });
    }
    const message =
      error instanceof Error ? error.message : "";

    if (message === "ADJUSTMENT_NOT_FOUND") {
      return NextResponse.json(
        { success: false, message: "Adjustment not found." },
        { status: 404 }
      );
    }

    if (message === "ADJUSTMENT_ALREADY_PROCESSED") {
      return NextResponse.json(
        {
          success: false,
          message: "This adjustment has already been processed.",
        },
        { status: 409 }
      );
    }

    if (message === "ADJUSTMENT_HAS_NO_ITEMS") {
      return NextResponse.json(
        {
          success: false,
          message: "Adjustment has no products.",
        },
        { status: 400 }
      );
    }

    if (message === "PRODUCT_INACTIVE") {
      return NextResponse.json(
        {
          success: false,
          message: "An inactive product cannot be adjusted.",
        },
        { status: 400 }
      );
    }

    if (message.startsWith("INSUFFICIENT_STOCK:")) {
      const productName = message.split(":")[1];

      return NextResponse.json(
        {
          success: false,
          message: `Insufficient stock for product: ${productName}.`,
        },
        { status: 409 }
      );
    }

    if (message === "INVENTORY_NOT_FOUND") {
      return NextResponse.json(
        {
          success: false,
          message: "Product inventory was not found.",
        },
        { status: 404 }
      );
    }

    console.error("Approve adjustment error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to approve stock adjustment.",
      },
      { status: 500 }
    );
  }
}