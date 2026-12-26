import { invoiceNumber } from "@/services/invoice-number";
import { InvalidSales, requireActiveSales } from "@/services/sales";
import { issueAvailableStock, InsufficientStock } from "@/services/stock-calculation.service";
import { notifyStockOut } from "@/services/notification.service";
import { stockRequest, stockConflict } from "@/services/stock-request";

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permission-guard";
import { generateReferenceNumber } from "@/lib/reference-number";

export async function POST(request: NextRequest) {
  try {
    const auth = await requirePermission(request, "stock_out.create");

    if (auth.response || !auth.user) {
      return auth.response;
    }

    const body = await request.json().catch(() => null);
    const identity = await stockRequest(request, body, auth.user.id, false);
    if (identity.response) return identity.response;
    const invoice = invoiceNumber.safeParse(body.invoiceNumber);
    if (!invoice.success) {
      return NextResponse.json({ success: false, message: "Enter an invoice number of up to 60 characters." }, { status: 400 });
    }

    const {
      cashCustomerName,
      cashCustomerPhone,
      productId,
      quantity,
      date,
      note,
      deliveryStaffId,
    } = body;

    if (!productId || !quantity) {
      return NextResponse.json(
        {
          success: false,
          message: "Product and quantity are required.",
        },
        { status: 400 }
      );
    }

    if (
      typeof quantity !== "number" ||
      !Number.isInteger(quantity) ||
      quantity <= 0
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Quantity must be a positive whole number.",
        },
        { status: 400 }
      );
    }

    if (
      cashCustomerName !== undefined &&
      cashCustomerName !== null &&
      typeof cashCustomerName !== "string"
    ) {
      return NextResponse.json(
        { success: false, message: "Invalid customer name." },
        { status: 400 }
      );
    }

    if (
      cashCustomerPhone !== undefined &&
      cashCustomerPhone !== null &&
      typeof cashCustomerPhone !== "string"
    ) {
      return NextResponse.json(
        { success: false, message: "Invalid customer phone." },
        { status: 400 }
      );
    }

    if (note !== undefined && note !== null && typeof note !== "string") {
      return NextResponse.json(
        { success: false, message: "Invalid note." },
        { status: 400 }
      );
    }

    const stockOutDate = date ? new Date(date) : new Date();

    if (Number.isNaN(stockOutDate.getTime())) {
      return NextResponse.json(
        { success: false, message: "Invalid stock out date." },
        { status: 400 }
      );
    }

    const product = await prisma.product.findUnique({
      where: { id: productId },
      include: {
        inventory: true,
      },
    });

    if (!product || product.status !== "ACTIVE") {
      return NextResponse.json(
        { success: false, message: "Active product not found." },
        { status: 404 }
      );
    }

    if (!product.inventory) {
      return NextResponse.json(
        { success: false, message: "Product inventory not found." },
        { status: 404 }
      );
    }


    if (deliveryStaffId) {
      const staff = await prisma.deliveryStaff.findUnique({
        where: { id: deliveryStaffId },
      });

      if (!staff || staff.status !== "ACTIVE") {
        return NextResponse.json(
          {
            success: false,
            message: "Active delivery staff not found.",
          },
          { status: 404 }
        );
      }
    }

    const result = await prisma.$transaction(async (tx) => {
      const salesId = await requireActiveSales(tx, body.salesId);
      const { stockAfter, stockBefore } = await issueAvailableStock(tx, productId, quantity);
      const referenceNumber = await generateReferenceNumber("STOCK_OUT", tx);
      const deliveryReferenceNumber = deliveryStaffId
        ? await generateReferenceNumber("DELIVERY", tx)
        : null;
      const stockOut = await tx.stockOut.create({
        data: {
          referenceNumber,
          dispatchRequestId: identity.id,
          dispatchRequestHash: identity.hash,
          type: "CASH_CUSTOMER",
          cashCustomerName: cashCustomerName?.trim() || null,
          cashCustomerPhone: cashCustomerPhone?.trim() || null,
          salesId,
          invoiceNumber: invoice.data,
          date: stockOutDate,
          note: note?.trim() || null,
          recordedById: auth.user!.id,
          items: {
            create: {
              productId,
              quantity,
            },
          },
          ...(deliveryStaffId
            ? {
              delivery: {
                create: {
                  referenceNumber: deliveryReferenceNumber!,
                  deliveryStaff: {
                    connect: {
                      id: deliveryStaffId,
                    },
                  },
                  status: "ON_DELIVERY",
                  pickedUpAt: new Date(),
                },
              },
            }
            : {}),
        },
        include: {
          items: {
            include: {
              product: true,
            },
          },
          delivery: {
            include: {
              deliveryStaff: true,
            },
          },
        },
      });

      await tx.stockMovement.create({
        data: {
          productId,
          movementType: "STOCK_OUT",
          direction: "OUT",
          quantity,
          stockBefore,
          stockAfter,
          referenceType: "STOCK_OUT",
          referenceId: stockOut.id,
          performedById: auth.user!.id,
          note: note?.trim() || "Cash customer stock out",
        },
      });

      await tx.activityLog.create({
        data: {
          userId: auth.user!.id,
          action: "STOCK_OUT",
          module: "STOCK_OUT",
          description: `Cash customer stock out: ${product.name}, quantity ${quantity}.`,
          referenceType: "STOCK_OUT",
          referenceId: stockOut.id,
        },
      });

      return stockOut;
    }, { isolationLevel: "Serializable" });

    await notifyStockOut(result.id, "Cash Customer Stock Out", `${quantity} ${product.unit} of ${product.name} has been issued.`);

    return NextResponse.json(
      {
        success: true,
        message: "Cash customer stock out completed successfully.",
        data: result,
      },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof InvalidSales) {
      return NextResponse.json({ success: false, message: error.message }, { status: 400 });
    }
    const conflict = stockConflict(error);
    if (conflict) return conflict;

    if (error instanceof InsufficientStock) {
      return NextResponse.json({ success: false, message: error.message,
        availableQuantity: error.availableQuantity, requestedQuantity: error.requestedQuantity,
      }, { status: 400 });
    }

    console.error("Stock Out failed", error instanceof Error ? error.name : "unknown");
    return NextResponse.json(
      {
        success: false,
        message: "Failed to complete cash customer stock out.",
      },
      { status: 500 }
    );
  }
}
