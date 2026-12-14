import { stockRequest, stockConflict } from "@/services/stock-request";
import { NextRequest, NextResponse } from "next/server";
import { generateReferenceNumber } from "@/lib/reference-number";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permission-guard";

export async function POST(request: NextRequest) {
  try {
    // 1. Authentication and permission
    const auth = await requirePermission(
      request,
      "stock_in.create"
    );

    if (auth.response) {
      return auth.response;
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

    // 2. Read request body
    const body: unknown = await request.json().catch(() => null);
    const identity = await stockRequest(request, body, auth.user.id, true);
    if (identity.response) return identity.response;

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

    const data = body as Record<string, unknown>;

    // 3. Validate allowed fields
    const allowedFields = [
      "customerId",
      "productId",
      "quantity",
      "returnReason",
      "date",
      "note",
    ];

    const unsupportedFields = Object.keys(data).filter(
      (field) => !allowedFields.includes(field)
    );

    if (unsupportedFields.length > 0) {
      return NextResponse.json(
        {
          success: false,
          message: "Unsupported request fields.",
          unsupportedFields,
        },
        { status: 400 }
      );
    }

    // 4. Validate Product ID
    if (
      typeof data.productId !== "string" ||
      !data.productId.trim()
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Product ID is required.",
        },
        { status: 400 }
      );
    }

    const productId = data.productId.trim();

    // 5. Validate optional Customer ID
    let customerId: string | undefined;

    if (data.customerId !== undefined && data.customerId !== null) {
      if (
        typeof data.customerId !== "string" ||
        !data.customerId.trim()
      ) {
        return NextResponse.json(
          {
            success: false,
            message: "Invalid Customer ID.",
          },
          { status: 400 }
        );
      }

      customerId = data.customerId.trim();
    }

    // 6. Validate quantity
    if (
      typeof data.quantity !== "number" ||
      !Number.isSafeInteger(data.quantity) ||
      data.quantity <= 0
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Quantity must be a positive integer.",
        },
        { status: 400 }
      );
    }

    const quantity = data.quantity;

    // 7. Validate return reason
    if (
      typeof data.returnReason !== "string" ||
      !data.returnReason.trim()
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Return reason is required.",
        },
        { status: 400 }
      );
    }

    const returnReason = data.returnReason.trim();

    // 8. Validate optional note
    if (
      data.note !== undefined &&
      data.note !== null &&
      typeof data.note !== "string"
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Note must be a string or null.",
        },
        { status: 400 }
      );
    }

    const optionalNote =
      typeof data.note === "string"
        ? data.note.trim()
        : "";

    // Store return reason and optional note together
    const note = optionalNote
      ? `Return Reason: ${returnReason}\nNote: ${optionalNote}`
      : `Return Reason: ${returnReason}`;

    // 9. Validate date
    let stockInDate = new Date();

    if (data.date !== undefined) {
      if (typeof data.date !== "string") {
        return NextResponse.json(
          {
            success: false,
            message: "Date must be a valid date string.",
          },
          { status: 400 }
        );
      }

      stockInDate = new Date(data.date);

      if (Number.isNaN(stockInDate.getTime())) {
        return NextResponse.json(
          {
            success: false,
            message: "Invalid Customer Return date.",
          },
          { status: 400 }
        );
      }
    }

    // 11. Execute database transaction
    const result = await prisma.$transaction(
      async (tx) => {
        // Check Product
        const product = await tx.product.findFirst({
          where: {
            id: productId,
            status: "ACTIVE",
          },
          select: {
            id: true,
            name: true,
            unit: true,
          },
        });

        if (!product) {
          throw new Error("PRODUCT_NOT_FOUND");
        }

        // Check Customer if provided
        if (customerId) {
          const customer = await tx.customer.findFirst({
            where: {
              id: customerId,
              status: "ACTIVE",
            },
            select: {
              id: true,
              fullName: true,
            },
          });

          if (!customer) {
            throw new Error("CUSTOMER_NOT_FOUND");
          }
        }

        // Read current inventory
        const existingInventory =
          await tx.inventory.findUnique({
            where: {
              productId_warehouseId: { productId, warehouseId: "default-warehouse" },
            },
            select: {
              currentQuantity: true,
            },
          });

        const stockBefore =
          existingInventory?.currentQuantity ?? 0;

        const stockAfter = stockBefore + quantity;

        // Create Stock In record
        const referenceNumber = await generateReferenceNumber("STOCK_IN", tx);
        const stockIn = await tx.stockIn.create({
          data: {
            referenceNumber,
            receiptRequestId: identity.id,
            receiptRequestHash: identity.hash,
            type: "CUSTOMER_RETURN",
            status: "RECEIVED",
            customerId: customerId ?? null,
            date: stockInDate,
            note,
            receivedById: auth.user.id,
          },
        });

        // Create Stock In Item
        await tx.stockInItem.create({
          data: {
            stockInId: stockIn.id,
            productId,
            receivedQuantity: quantity,
            note: returnReason,
          },
        });

        // Increase Inventory
        await tx.inventory.upsert({
          where: {
            productId_warehouseId: { productId, warehouseId: "default-warehouse" },
          },
          create: {
            productId,
            currentQuantity: quantity,
          },
          update: {
            currentQuantity: {
              increment: quantity,
            },
          },
        });

        // Create Stock Movement
        await tx.stockMovement.create({
          data: {
            productId,
            movementType: "STOCK_IN",
            direction: "IN",
            quantity,
            stockBefore,
            stockAfter,
            referenceType: "STOCK_IN",
            referenceId: stockIn.id,
            performedById: auth.user.id,
            performedAt: stockInDate,
            note,
          },
        });

        // Create Activity Log
        await tx.activityLog.create({
          data: {
            userId: auth.user.id,
            action: "STOCK_IN",
            module: "STOCK_IN",
            description:
              `Customer return received: ${quantity} ${product.unit} of ${product.name}. Reference: ${referenceNumber}.`,
            referenceType: "STOCK_IN",
            referenceId: stockIn.id,
            newData: {
              referenceNumber,
              type: "CUSTOMER_RETURN",
              customerId: customerId ?? null,
              productId,
              productName: product.name,
              quantity,
              returnReason,
              stockBefore,
              stockAfter,
            },
          },
        });

        // Create Notification
        await tx.notification.create({
          data: {
            userId: auth.user.id,
            type: "STOCK_IN",
            title: "Customer Return Received",
            message:
              `${quantity} ${product.unit} of ${product.name} returned to inventory.`,
            referenceType: "STOCK_IN",
            referenceId: stockIn.id,
          },
        });

        // Return complete Stock In record
        return tx.stockIn.findUniqueOrThrow({
          where: {
            id: stockIn.id,
          },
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
                    minimumStock: true,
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
      },
      {
        isolationLevel:
          Prisma.TransactionIsolationLevel.Serializable,
      }
    );

    return NextResponse.json(
      {
        success: true,
        message: "Customer return registered successfully.",
        data: result,
      },
      { status: 201 }
    );
  } catch (error) {
    const conflict = stockConflict(error);
    if (conflict) return conflict;
    console.error("CUSTOMER RETURN ERROR:", error);

    if (
      error instanceof Error &&
      error.message === "PRODUCT_NOT_FOUND"
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Product not found or product is inactive.",
        },
        { status: 404 }
      );
    }

    if (
      error instanceof Error &&
      error.message === "CUSTOMER_NOT_FOUND"
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Customer not found or customer is inactive.",
        },
        { status: 404 }
      );
    }

    if (
      error instanceof Prisma.PrismaClientKnownRequestError
    ) {
      if (error.code === "P2002") {
        return NextResponse.json(
          {
            success: false,
            message: "Duplicate Stock In reference number.",
          },
          { status: 409 }
        );
      }

      if (error.code === "P2034") {
        return NextResponse.json(
          {
            success: false,
            message:
              "Inventory was modified by another transaction. Please try again.",
          },
          { status: 409 }
        );
      }
    }

    return NextResponse.json(
      {
        success: false,
        message: "Failed to register customer return.",
      },
      { status: 500 }
    );
  }
}