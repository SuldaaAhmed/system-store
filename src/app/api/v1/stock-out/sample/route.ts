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

    const {
      sampleTakenBy,
      sampleGivenTo,
      samplePurpose,
      productId,
      quantity,
      date,
      note,
    } = body;

    if (
      !sampleTakenBy ||
      !sampleGivenTo ||
      !samplePurpose ||
      !productId ||
      quantity === undefined
    ) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Sample taken by, sample given to, purpose, product and quantity are required.",
        },
        { status: 400 }
      );
    }

    if (
      typeof sampleTakenBy !== "string" ||
      typeof sampleGivenTo !== "string" ||
      typeof samplePurpose !== "string" ||
      !sampleTakenBy.trim() ||
      !sampleGivenTo.trim() ||
      !samplePurpose.trim()
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Sample information must be valid text.",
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
        { success: false, message: "Invalid sample date." },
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


    const result = await prisma.$transaction(async (tx) => {
      const { stockAfter, stockBefore } = await issueAvailableStock(tx, productId, quantity);
      const referenceNumber = await generateReferenceNumber("STOCK_OUT", tx);
      const stockOut = await tx.stockOut.create({
        data: {
          referenceNumber,
          dispatchRequestId: identity.id,
          dispatchRequestHash: identity.hash,
          type: "SAMPLE",
          sampleTakenBy: sampleTakenBy.trim(),
          sampleGivenTo: sampleGivenTo.trim(),
          samplePurpose: samplePurpose.trim(),
          date: stockOutDate,
          note: note?.trim() || null,
          recordedById: auth.user!.id,
          items: {
            create: {
              productId,
              quantity,
            },
          },
        },
        include: {
          items: {
            include: {
              product: true,
            },
          },
          recordedBy: {
            select: {
              id: true,
              name: true,
              username: true,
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
          note: `Sample: ${samplePurpose.trim()}`,
        },
      });

      await tx.activityLog.create({
        data: {
          userId: auth.user!.id,
          action: "STOCK_OUT",
          module: "STOCK_OUT",
          description:
            `Sample issued. Taken by: ${sampleTakenBy.trim()}, ` +
            `given to: ${sampleGivenTo.trim()}, purpose: ${samplePurpose.trim()}, ` +
            `product: ${product.name}, quantity: ${quantity}.`,
          referenceType: "STOCK_OUT",
          referenceId: stockOut.id,
        },
      });

      return stockOut;
    }, { isolationLevel: "Serializable" });

    await notifyStockOut(result.id, "Sample Stock Out", `${quantity} ${product.unit} of ${product.name} issued as a sample to ${sampleGivenTo.trim()}.`);

    return NextResponse.json(
      {
        success: true,
        message: "Sample stock out completed successfully.",
        data: result,
      },
      { status: 201 }
    );
  } catch (error) {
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
        message: "Failed to complete sample stock out.",
      },
      { status: 500 }
    );
  }
}