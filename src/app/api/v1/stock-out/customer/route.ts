import { joinInvoice, invoiceKey, lockInvoice } from "@/services/invoice-group";
import { assignOfficer } from "@/services/pod";
import { invoiceNumber } from "@/services/invoice-number";
import { InvalidSales, requireActiveSales } from "@/services/sales";
import { customerStockItems, issueCustomerItems } from "@/services/customer-stock-items";
import { InsufficientStock } from "@/services/stock-calculation.service";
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
      date,
      note,
      deliveryStaffId,
    } = body;

    if (typeof customerId !== "string" || !customerId) {
      return NextResponse.json({ success: false, message: "Customer is required." }, { status: 400 });
    }
    const parsed = customerStockItems.safeParse(body.items === undefined ? [body] : body.items);
    if (!parsed.success) {
      return NextResponse.json({
        success: false, message: "Select distinct products with valid quantities and a reason for each bonus.",
      }, { status: 400 });
    }
    const items = parsed.data;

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

    const products = await prisma.product.findMany({
      where: { id: { in: items.map(i => i.productId) }, status: "ACTIVE" },
      select: { id: true, name: true, unit: true, inventory: { select: { productId: true } } },
    });
    if (products.length !== items.length || products.some(p => !p.inventory)) {
      return NextResponse.json(
        { success: false, message: "Active product or inventory not found." },
        { status: 404 }
      );
    }
    const quantities = new Map(items.map(i => [i.productId, i]));
    const summary = products.map(p => { const line = quantities.get(p.id)!; return `${line.quantity} ${p.unit} of ${p.name}${line.bonusQuantity ? ` (${line.quantity - line.bonusQuantity} sale + ${line.bonusQuantity} bonus: ${line.bonusReason})` : ""}`; }).join(", ");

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
        let invoiceOfficerId = await assignOfficer(tx, body.invoiceOfficerId, deliveryStaffId, invoice.data);
        const invoiceGroupId = deliveryStaffId ? await joinInvoice(tx, invoiceOfficerId, invoice.data, customerId) : undefined;
        if (invoiceGroupId && !invoiceOfficerId) {
          invoiceOfficerId = (await tx.delivery.findFirst({ where: { invoiceGroupId, invoiceOfficerId: { not: null } } }))?.invoiceOfficerId ?? undefined;
        }
        if (!deliveryStaffId && invoice.data && customerId) {
          const key = invoiceKey(invoice.data, customerId);
          const grouped = await tx.invoiceGroup.findUnique({ where: { key } });
          if (grouped) {
            await lockInvoice(tx, grouped.id);
            throw new Error("INVOICE_GROUP: Choose a driver to add goods to an existing delivery invoice.");
          }
        }
        const movements = await issueCustomerItems(tx, items);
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
            items: { create: items },
            ...(deliveryStaffId
              ? {
                  delivery: {
                    create: {
                      referenceNumber: deliveryReferenceNumber!,
                      ...(invoiceGroupId ? { invoiceGroup: { connect: { id: invoiceGroupId } } } : {}),
                      ...(invoiceOfficerId ? { invoiceOfficer: { connect: { id: invoiceOfficerId } } } : {}),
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
        await tx.stockMovement.createMany({
          data: movements.map(movement => ({
            ...movement,
            movementType: "STOCK_OUT",
            direction: "OUT",
            referenceType: "STOCK_OUT",
            referenceId: stockOut.id,
            performedById: auth.user.id,
            note:
              note?.trim() ||
              `Stock issued to ${customer.fullName}`,
          })),
        });

        // Create activity log.
        await tx.activityLog.create({
          data: {
            userId: auth.user.id,
            action: "STOCK_OUT",
            module: "STOCK_OUT",
            description: `Stock issued to customer ${customer.fullName}: ${summary}.`,
            referenceType: "STOCK_OUT",
            referenceId: stockOut.id,
          },
        });

        return stockOut;
      },
      { isolationLevel: "Serializable", maxWait: 10000, timeout: 15000 }
    );

    await notifyStockOut(result.id, "Customer Stock Out", `${summary} issued to ${customer.fullName}.`);

    return NextResponse.json(
      {
        success: true,
        message: "Customer stock out completed successfully.",
        data: result,
      },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("INVOICE_GROUP:")) return NextResponse.json({ success: false, message: error.message.slice(15) }, { status: 409 });
    if (error instanceof Error && error.message === "POD_ASSIGNMENT") return NextResponse.json({ success: false, message: "Select an active Invoice Officer, driver and invoice number." }, { status: 400 });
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
