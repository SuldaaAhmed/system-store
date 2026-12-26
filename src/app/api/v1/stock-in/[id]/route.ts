import { transferScope } from "@/modules/stock-out/transfer.service";
import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permission-guard";

type RouteContext = {
  params: Promise<{
    id: string;
  }>;
};

export async function GET(
  request: NextRequest,
  { params }: RouteContext
) {
  try {
    const auth = await requirePermission(
      request,
      "stock_in.read"
    );

    if (auth.response) {
      return auth.response;
    }

    const { id } = await params;

    if (!id) {
      return NextResponse.json(
        {
          success: false,
          message: "Stock In ID is required.",
        },
        { status: 400 }
      );
    }

    const stockIn = await prisma.stockIn.findUnique({
      where: { id, AND: [{ OR: [{ dispatchedTransferId: null }, { dispatchedTransfer: { is: transferScope(auth.user, true) } }] }] },

      omit: { receiptRequestHash: true },
      include: {
        verifiedBy: { select: { name: true } },
        customer: {
          select: {
            id: true,
            fullName: true,
            phone: true,
            email: true,
            customerType: true,
          },
        },

        receivedBy: {
          select: {
            id: true,
            name: true,
            username: true,
          },
        },

        items: {
          include: {
            product: {
              select: {
                id: true,
                name: true,
                unit: true,
                minimumStock: true,
                category: {
                  select: {
                    id: true,
                    name: true,
                  },
                },
                inventory: {
                  select: {
                    currentQuantity: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!stockIn) {
      return NextResponse.json(
        {
          success: false,
          message: "Stock In record not found.",
        },
        { status: 404 }
      );
    }

    const { receiptRequestId, ...record } = stockIn;
    return NextResponse.json(
      {
        success: true,
        message: "Stock In details retrieved successfully.",
        data: { ...record, manualTransfer: Boolean(receiptRequestId && !record.dispatchedTransferId) },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("GET STOCK IN BY ID ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to retrieve Stock In details.",
      },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: RouteContext
) {
  try {
    const auth = await requirePermission(
      request,
      "stock_in.update"
    );

    if (auth.response) {
      return auth.response;
    }

    const { id } = await params;

    if (!id) {
      return NextResponse.json(
        {
          success: false,
          message: "Stock In ID is required.",
        },
        { status: 400 }
      );
    }

    const existing = await prisma.stockIn.findUnique({
      where: { id, AND: [{ dispatchedTransferId: null }, { receiptRequestId: null }] },
    });

    if (!existing) {
      return NextResponse.json(
        {
          success: false,
          message: "Stock In record not found.",
        },
        { status: 404 }
      );
    }

    const body = await request.json();

    if (
      !body ||
      typeof body !== "object" ||
      Array.isArray(body)
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid request body.",
        },
        { status: 400 }
      );
    }

    const updates: {
      note?: string | null;
      contactPerson?: string | null;
      phone?: string | null;
      transferReference?: string | null;
    } = {};

    const oldData: Record<string, unknown> = {};
    const newData: Record<string, unknown> = {};

    // Update Note
    if (Object.prototype.hasOwnProperty.call(body, "note")) {
      if (
        body.note !== null &&
        typeof body.note !== "string"
      ) {
        return NextResponse.json(
          {
            success: false,
            message: "Note must be a string or null.",
          },
          { status: 400 }
        );
      }

      const value =
        typeof body.note === "string"
          ? body.note.trim()
          : null;

      oldData.note = existing.note;
      newData.note = value;
      updates.note = value;
    }

    // Transfer-specific fields
    const transferFields = [
      "contactPerson",
      "phone",
      "transferReference",
    ] as const;

    for (const field of transferFields) {
      if (
        Object.prototype.hasOwnProperty.call(body, field)
      ) {
        if (existing.type !== "TRANSFER_IN") {
          return NextResponse.json(
            {
              success: false,
              message:
                `${field} can only be updated for TRANSFER_IN records.`,
            },
            { status: 400 }
          );
        }

        const value = body[field];

        if (
          value !== null &&
          typeof value !== "string"
        ) {
          return NextResponse.json(
            {
              success: false,
              message: `${field} must be a string or null.`,
            },
            { status: 400 }
          );
        }

        const cleanValue =
          typeof value === "string"
            ? value.trim() || null
            : null;

        if (field === "contactPerson" && existing.driverName && !cleanValue) {
          return NextResponse.json({ success: false, message: "Sender name is required." }, { status: 400 });
        }
        oldData[field] = existing[field];
        newData[field] = cleanValue;
        updates[field] = cleanValue;
      }
    }

    // Prevent unsupported fields and quantity changes
    const allowedFields = [
      "note",
      ...transferFields,
    ];

    const unsupportedFields = Object.keys(body).filter(
      (field) => !allowedFields.includes(field)
    );

    if (unsupportedFields.length > 0) {
      return NextResponse.json(
        {
          success: false,
          message: "Some fields cannot be updated.",
          unsupportedFields,
          explanation:
            "Stock quantities, product, type, customer and received date cannot be changed through this endpoint. Use Stock Adjustment for stock corrections.",
        },
        { status: 400 }
      );
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json(
        {
          success: false,
          message: "No valid fields were provided for update.",
        },
        { status: 400 }
      );
    }

    if (!auth.user) {
      return NextResponse.json(
        {
          success: false,
          message: "Authentication required.",
        },
        { status: 401 }
      );
    }

    // Update record and write activity log together
    const updatedStockIn = await prisma.$transaction(
      async (tx) => {
        const updated = await tx.stockIn.update({
          where: { id },
          data: updates,
          include: {
            customer: {
              select: {
                id: true,
                fullName: true,
                phone: true,
              },
            },
            receivedBy: {
              select: {
                id: true,
                name: true,
                username: true,
              },
            },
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
          },
        });

        await tx.activityLog.create({
          data: {
            userId: auth.user.id,
            action: "UPDATE",
            module: "STOCK_IN",
            description:
              `Updated Stock In record ${existing.referenceNumber}.`,
            referenceType: "STOCK_IN",
            referenceId: existing.id,
            oldData: oldData as Prisma.InputJsonValue,
            newData: newData as Prisma.InputJsonValue,
          },
        });

        return updated;
      }
    );

    return NextResponse.json(
      {
        success: true,
        message: "Stock In record updated successfully.",
        data: updatedStockIn,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("UPDATE STOCK IN ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to update Stock In record.",
      },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: RouteContext
) {
  try {
    const auth = await requirePermission(
      request,
      "stock_in.delete"
    );

    if (auth.response) {
      return auth.response;
    }

    const { id } = await params;

    const stockIn = await prisma.stockIn.findUnique({
      where: { id, AND: [{ dispatchedTransferId: null }, { receiptRequestId: null }] },
      select: {
        id: true,
        referenceNumber: true,
      },
    });

    if (!stockIn) {
      return NextResponse.json(
        {
          success: false,
          message: "Stock In record not found.",
        },
        { status: 404 }
      );
    }

    return NextResponse.json(
      {
        success: false,
        message:
          "Stock In records cannot be deleted because they are part of the inventory audit history.",
        explanation:
          "Use Stock Adjustment to correct inventory quantities. The original Stock In record must remain unchanged.",
      },
      { status: 409 }
    );
  } catch (error) {
    console.error("DELETE STOCK IN ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to process Stock In delete request.",
      },
      { status: 500 }
    );
  }
}