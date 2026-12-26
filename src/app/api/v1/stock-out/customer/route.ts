import { invoiceNumber } from "@/services/invoice-number";
import { InvalidSales, requireActiveSales } from "@/services/sales";
import { issueAvailableStock, InsufficientStock } from "@/services/stock-calculation.service";
import { notifyStockOut } from "@/services/notification.service";
import { stockRequest, stockConflict } from "@/services/stock-request";
﻿
import { NextRequest, NextResponse } from "next/server";


import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permission-guard";
import { generateReferenceNumber } from "@/lib/reference-number";

export async function POST(request: NextRequest) {


  try {
    const auth = await requirePermission(request, "stock_out.create");

    if (auth.response) {
      return auth.response;
    }

    if (!auth.user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized." },
        { status: 401 }
      );
    }

    const body = await request.json().catch(() => null);
    const identity = await stockRequest(request, body, auth.user.id, false);
    if (identity.response) return identity.response;
    const invoice = invoiceNumber.safeParse(body.invoiceNumber);
    if (!invoice.success) {
      return NextResponse.json({ success: false, message: "Enter an invoice number of up to 60 characters." }, { status: 400 });
    }

    const {
      customerId,
      productId,
      quantity,
      date,
      note,
      deliveryStaffId,
    } = body;

    if (!customerId || !productId || quantity === undefined) {
      return NextResponse.json(
        {
          success: false,
          message: "Customer, product and quantity are required.",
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

    // Validate customer.
    const customer = await prisma.customer.findUnique({
      where: { id: customerId },
      select: {
        id: true,
        fullName: true,
        status: true,
      },
    });

    if (!customer || customer.status !== "ACTIVE") {
      return NextResponse.json(
        {
          success: false,
          message: "Active customer not found.",
        },
        { status: 404 }
      );
    }

    // Validate product without loading inventory.
    const product = await prisma.product.findUnique({
      where: { id: productId },
      select: {
        id: true,
        name: true,
        unit: true,
        status: true,
      },
    });

    if (!product || product.status !== "ACTIVE") {
      return NextResponse.json(
        { success: false, message: "Active product not found." },
        { status: 404 }
      );
    }

    // Validate delivery staff when supplied.
    if (deliveryStaffId) {
      const staff = await prisma.deliveryStaff.findUnique({
        where: { id: deliveryStaffId },
        select: {
          id: true,
          status: true,
        },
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

    // Critical inventory and stock-out operations remain atomic.
    const result = await prisma.$transaction(
      async (tx) => {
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
            type: "CUSTOMER",
            customerId,
            salesId,
            invoiceNumber: invoice.data,
            date: stockOutDate,
            note: note?.trim() || null,
            recordedById: auth.user.id,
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
            customer: true,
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

        // Create stock movement.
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
            performedById: auth.user.id,
            note:
              note?.trim() ||
              `Stock issued to ${customer.fullName}`,
          },
        });

        // Create activity log.
        await tx.activityLog.create({
          data: {
            userId: auth.user.id,
            action: "STOCK_OUT",
            module: "STOCK_OUT",
            description: `Stock issued to customer ${customer.fullName}: ${product.name}, quantity ${quantity}.`,
            referenceType: "STOCK_OUT",
            referenceId: stockOut.id,
          },
        });

        return stockOut;
      },
      { isolationLevel: "Serializable", maxWait: 10000, timeout: 15000 }
    );

    await notifyStockOut(result.id, "Customer Stock Out", `${quantity} ${product.unit} of ${product.name} issued to ${customer.fullName}.`);

    return NextResponse.json(
      {
        success: true,
        message: "Customer stock out completed successfully.",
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
        message: "Failed to complete customer stock out.",
      },
      { status: 500 }
    );
  }
}
