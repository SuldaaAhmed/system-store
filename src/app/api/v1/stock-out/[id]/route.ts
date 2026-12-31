import { transferScope } from "@/modules/stock-out/transfer.service";
import { requireDraftInvoice, joinInvoice } from "@/services/invoice-group";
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
    const auth = await requirePermission(request, "stock_out.read");

    if (auth.response || !auth.user) {
      return auth.response;
    }

    const { id } = await context.params;

    const stockOut = await prisma.stockOut.findUnique({
      where: { id, AND: [{ OR: [{ transferStatus: null }, transferScope(auth.user)] }] },
      omit: { dispatchRequestId: true, dispatchRequestHash: true },
      include: {
        sourceWarehouse: { select: { name: true } },
        destinationWarehouse: { select: { name: true } },
        sales: { select: { id: true, name: true } },
        customer: true,
        items: {
          include: {
            itemCorrection: { select: { id: true, postedAt: true, originalId: true, reversalId: true, replacementId: true } },
            product: {
              include: {
                category: true,
                inventory: true,
              },
            },
          },
        },
        recordedBy: {
          select: {
            id: true,
            name: true,
            username: true,
          },
        },
        transferReceivedBy: {
          select: {
            id: true,
            name: true,
            username: true,
          },
        },
        delivery: {
          include: {
            deliveryStaff: true,
          },
        },
      },
    });

    if (!stockOut) {
      return NextResponse.json(
        {
          success: false,
          message: "Stock out record not found.",
        },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Stock out record retrieved successfully.",
      data: stockOut,
    });
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("INVOICE_GROUP:")) return NextResponse.json({ success: false, message: error.message.slice(15) }, { status: 409 });
    console.error("GET STOCK OUT BY ID ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to retrieve stock out record.",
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
    const auth = await requirePermission(request, "stock_out.update");

    if (auth.response || !auth.user) {
      return auth.response;
    }

    const { id } = await context.params;
    const body = await request.json();

    const existing = await prisma.stockOut.findUnique({
      where: { id, transferStatus: null },
    });

    if (!existing) {
      return NextResponse.json(
        {
          success: false,
          message: "Stock out record not found.",
        },
        { status: 404 }
      );
    }

    const allowedFields = [
      "note",
      "date",
      "cashCustomerName",
      "cashCustomerPhone",
      "sampleTakenBy",
      "sampleGivenTo",
      "samplePurpose",
      "contactPerson",
      "phone",
      "transferReference",
    ];

    const data: Record<string, any> = {};

    for (const field of allowedFields) {
      if (Object.prototype.hasOwnProperty.call(body, field)) {
        data[field] = body[field];
      }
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

    if (data.date !== undefined) {
      const parsedDate = new Date(data.date);

      if (Number.isNaN(parsedDate.getTime())) {
        return NextResponse.json(
          {
            success: false,
            message: "Invalid stock out date.",
          },
          { status: 400 }
        );
      }

      data.date = parsedDate;
    }

    if (data.note !== undefined && data.note !== null &&
        typeof data.note !== "string") {
      return NextResponse.json(
        {
          success: false,
          message: "Note must be a string.",
        },
        { status: 400 }
      );
    }

    if (
      existing.type !== "CASH_CUSTOMER" &&
      (data.cashCustomerName !== undefined ||
        data.cashCustomerPhone !== undefined)
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Cash customer fields are only allowed for CASH_CUSTOMER.",
        },
        { status: 400 }
      );
    }

    if (
      existing.type !== "SAMPLE" &&
      (data.sampleTakenBy !== undefined ||
        data.sampleGivenTo !== undefined ||
        data.samplePurpose !== undefined)
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Sample fields are only allowed for SAMPLE records.",
        },
        { status: 400 }
      );
    }

    if (
      existing.type !== "TRANSFER_OUT" &&
      (data.contactPerson !== undefined ||
        data.phone !== undefined ||
        data.transferReference !== undefined)
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Transfer fields are only allowed for TRANSFER_OUT records.",
        },
        { status: 400 }
      );
    }

    const updated = await prisma.$transaction(async (tx) => {
      if (data.cashCustomerName !== undefined || data.date !== undefined) {
        const linked = await tx.delivery.findUnique({ where: { stockOutId: id } });
        if (linked?.invoiceGroupId) {
          await requireDraftInvoice(tx, linked.id);
          const groupId = await joinInvoice(tx, linked.invoiceOfficerId ?? undefined, existing.invoiceNumber, existing.customerId, data.cashCustomerName ?? existing.cashCustomerName);
          await tx.delivery.update({ where: { id: linked.id }, data: { invoiceGroupId: groupId ?? null } });
        }
      }
      const result = await tx.stockOut.update({
        where: { id },
        data,
        include: {
          sales: { select: { id: true, name: true } },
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
          action: "UPDATE",
          module: "STOCK_OUT",
          description: `Updated stock out record ${existing.referenceNumber}.`,
          referenceType: "STOCK_OUT",
          referenceId: id,
          oldData: JSON.parse(JSON.stringify(existing)),
          newData: JSON.parse(JSON.stringify(result)),
        },
      });

      return result;
    });

    return NextResponse.json({
      success: true,
      message: "Stock out record updated successfully.",
      data: updated,
    });
  } catch (error) {
    console.error("PATCH STOCK OUT ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to update stock out record.",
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
    const auth = await requirePermission(request, "stock_out.delete");

    if (auth.response || !auth.user) {
      return auth.response;
    }

    const { id } = await context.params;

    const stockOut = await prisma.stockOut.findUnique({
      where: { id, transferStatus: null },
      select: {
        id: true,
        referenceNumber: true,
      },
    });

    if (!stockOut) {
      return NextResponse.json(
        {
          success: false,
          message: "Stock out record not found.",
        },
        { status: 404 }
      );
    }

    return NextResponse.json(
      {
        success: false,
        message:
          "Stock out records cannot be deleted because they affect inventory history. Use a stock adjustment to correct mistakes.",
      },
      { status: 409 }
    );
  } catch (error) {
    console.error("DELETE STOCK OUT ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to process stock out deletion.",
      },
      { status: 500 }
    );
  }
}