import { joinInvoice, invoiceKey, lockInvoice } from "@/services/invoice-group";
import { assignOfficer } from "@/services/pod";
import { invoiceNumber } from "@/services/invoice-number";
import { InvalidSales, requireActiveSales } from "@/services/sales";
import { customerStockItems, issueCustomerItems } from "@/services/customer-stock-items";
import { InsufficientStock } from "@/services/stock-calculation.service";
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
      date,
      note,
      deliveryStaffId,
    } = body;

    const parsed = customerStockItems.safeParse(body.items === undefined ? [body] : body.items);
    if (!parsed.success) {
      return NextResponse.json({
        success: false, message: "Select distinct products with valid quantities and a reason for each bonus.",
      }, { status: 400 });
    }
    const items = parsed.data;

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
        let invoiceOfficerId = await assignOfficer(tx, body.invoiceOfficerId, deliveryStaffId, invoice.data);
      const invoiceGroupId = deliveryStaffId ? await joinInvoice(tx, invoiceOfficerId, invoice.data, null, cashCustomerName) : undefined;
        if (invoiceGroupId && !invoiceOfficerId) {
          invoiceOfficerId = (await tx.delivery.findFirst({ where: { invoiceGroupId, invoiceOfficerId: { not: null } } }))?.invoiceOfficerId ?? undefined;
        }
      if (!deliveryStaffId && invoice.data && cashCustomerName?.trim()) {
        const key = invoiceKey(invoice.data, null, cashCustomerName);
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
          type: "CASH_CUSTOMER",
          cashCustomerName: cashCustomerName?.trim() || null,
          cashCustomerPhone: cashCustomerPhone?.trim() || null,
          salesId,
          invoiceNumber: invoice.data,
          date: stockOutDate,
          note: note?.trim() || null,
          recordedById: auth.user!.id,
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

      await tx.stockMovement.createMany({
        data: movements.map(movement => ({
          ...movement,
          movementType: "STOCK_OUT",
          direction: "OUT",
          referenceType: "STOCK_OUT",
          referenceId: stockOut.id,
          performedById: auth.user!.id,
          note: note?.trim() || "Cash customer stock out",
        })),
      });

      await tx.activityLog.create({
        data: {
          userId: auth.user!.id,
          action: "STOCK_OUT",
          module: "STOCK_OUT",
          description: `Cash customer stock out: ${summary}.`,
          referenceType: "STOCK_OUT",
          referenceId: stockOut.id,
        },
      });

      return stockOut;
    }, { isolationLevel: "Serializable" });

    await notifyStockOut(result.id, "Cash Customer Stock Out", `${summary} issued.`);

    return NextResponse.json(
      {
        success: true,
        message: "Cash customer stock out completed successfully.",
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
        message: "Failed to complete cash customer stock out.",
      },
      { status: 500 }
    );
  }
}
