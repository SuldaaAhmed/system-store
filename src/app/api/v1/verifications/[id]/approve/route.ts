import { shortageSnapshot } from "@/services/reservation-shortages";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permission-guard";

type RouteContext = {
    params: Promise<{ id: string }>;
};

function errorResponse(message: string, status = 400) {
    return NextResponse.json(
        { success: false, message },
        { status }
    );
}

// ==========================================
// PATCH: APPROVE VERIFICATION
// ==========================================

export async function PATCH(
    request: NextRequest,
    { params }: RouteContext
) {
    try {
        const auth = await requirePermission(
            request,
            "stock_verification.complete"
        );

        if (auth.response) return auth.response;

        const { id } = await params;

        const result = await prisma.$transaction(
            async (tx) => {
                const verification =
                    await tx.stockVerification.findUnique({
                        where: { id },
                        include: {
                            items: {
                                include: {
                                    product: {
                                        select: {
                                            id: true,
                                            name: true,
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

                if (!verification) {
                    throw new Error("VERIFICATION_NOT_FOUND");
                }

                if (verification.status !== "REVIEWED") {
                    throw new Error("VERIFICATION_NOT_REVIEWED");
                }

                if (verification.items.length === 0) {
                    throw new Error("NO_VERIFICATION_ITEMS");
                }

                // --------------------------------------
                // CHECK AND APPLY INVENTORY CHANGES
                // --------------------------------------

                const stockChanges = [];

                for (const item of verification.items) {
                    const currentQuantity =
                        item.product.inventory?.currentQuantity;

                    if (currentQuantity === undefined) {
                        throw new Error(
                            `INVENTORY_NOT_FOUND:${item.product.name}`
                        );
                    }

                    // Prevent approving an outdated stock snapshot.
                    if (currentQuantity !== item.systemQuantity) {
                        throw new Error(
                            `INVENTORY_CHANGED:${item.product.name}`
                        );
                    }

                    const expectedDifference =
                        item.physicalQuantity - item.systemQuantity;

                    if (item.difference !== expectedDifference) {
                        throw new Error(
                            `INVALID_DIFFERENCE:${item.product.name}`
                        );
                    }

                    // Compare-and-set: update only if stock still
                    // equals the original snapshot quantity.
                    const inventoryUpdate =
                        await tx.inventory.updateMany({
                            where: { warehouseId: "default-warehouse",
                                productId: item.productId,
                                currentQuantity: item.systemQuantity,
                            },
                            data: {
                                currentQuantity: item.physicalQuantity,
                            },
                        });

                    if (inventoryUpdate.count !== 1) {
                        throw new Error(
                            `INVENTORY_CHANGED:${item.product.name}`
                        );
                    }

                    // No movement is needed if there is no difference.
                    if (expectedDifference === 0) {
                        continue;
                    }

                    const isIncrease = expectedDifference > 0;

                    await tx.stockMovement.create({
                        data: {
                            productId: item.productId,
                            movementType: isIncrease
                                ? "ADJUSTMENT_IN"
                                : "ADJUSTMENT_OUT",
                            direction: isIncrease ? "IN" : "OUT",
                            quantity: Math.abs(expectedDifference),
                            stockBefore: item.systemQuantity,
                            stockAfter: item.physicalQuantity,
                            referenceType: "STOCK_VERIFICATION",
                            referenceId: verification.id,
                            performedById: auth.user!.id,
                            performedAt: new Date(),
                            note:
                                `Stock verification ${verification.referenceNumber}. ` +
                                `Physical count correction.`,
                        },
                    });

                    stockChanges.push({
                        productId: item.productId,
                        productName: item.product.name,
                        systemQuantity: item.systemQuantity,
                        physicalQuantity: item.physicalQuantity,
                        difference: expectedDifference,
                    });
                }

                // --------------------------------------
                // APPROVE VERIFICATION
                // --------------------------------------

                const approvedAt = new Date();

                const approved =
                    await tx.stockVerification.updateMany({
                        where: {
                            id,
                            status: "REVIEWED",
                        },
                        data: {
                            status: "APPROVED",
                            approvedById: auth.user!.id,
                            approvedAt,
                        },
                    });

                if (approved.count !== 1) {
                    throw new Error("VERIFICATION_ALREADY_PROCESSED");
                }

                // --------------------------------------
                // ACTIVITY LOG
                // --------------------------------------

                await tx.activityLog.create({
                    data: {
                        userId: auth.user!.id,
                        action: "APPROVE",
                        module: "STOCK_VERIFICATION",
                        description:
                            `Approved stock verification ${verification.referenceNumber}. ` +
                            `${stockChanges.length} products had stock corrections.`,
                        referenceType: "STOCK_VERIFICATION",
                        referenceId: verification.id,
                        oldData: {
                            status: "REVIEWED",
                        },
                        newData: {
            reservationShortages: await shortageSnapshot(verification.items.map(item => item.productId), tx),
                            status: "APPROVED",
                            approvedAt: approvedAt.toISOString(),
                            stockChanges,
                        },
                    },
                });

                return tx.stockVerification.findUniqueOrThrow({
                    where: { id },
                    include: {
                        items: {
                            include: {
                                product: {
                                    include: {
                                        inventory: true,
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
                        reviewedBy: {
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
            },
            {
                isolationLevel: "Serializable",
            }
        );

        return NextResponse.json({
            success: true,
            message:
                "Stock verification approved. Inventory has been updated successfully.",
            data: result,
        });
    } catch (error) {
        console.error("APPROVE VERIFICATION ERROR:", error);

        if (error instanceof Error) {
            if (error.message === "VERIFICATION_NOT_FOUND") {
                return errorResponse(
                    "Stock verification not found.",
                    404
                );
            }

            if (error.message === "VERIFICATION_NOT_REVIEWED") {
                return errorResponse(
                    "Only reviewed verifications can be approved.",
                    409
                );
            }

            if (error.message === "NO_VERIFICATION_ITEMS") {
                return errorResponse(
                    "This verification has no products.",
                    400
                );
            }

            if (
                error.message.startsWith("INVENTORY_NOT_FOUND:")
            ) {
                return errorResponse(
                    `Inventory record is missing for ${error.message.replace("INVENTORY_NOT_FOUND:", "")}.`,
                    404
                );
            }

            if (
                error.message.startsWith("INVENTORY_CHANGED:")
            ) {
                return errorResponse(
                    `Stock has changed for ${error.message.replace("INVENTORY_CHANGED:", "")}. Approval was stopped. Create a new verification.`,
                    409
                );
            }

            if (
                error.message.startsWith("INVALID_DIFFERENCE:")
            ) {
                return errorResponse(
                    `Verification difference is incorrect for ${error.message.replace("INVALID_DIFFERENCE:", "")}. Update and review the verification again.`,
                    409
                );
            }

            if (
                error.message === "VERIFICATION_ALREADY_PROCESSED"
            ) {
                return errorResponse(
                    "This verification has already been processed.",
                    409
                );
            }
        }

        if (
            typeof error === "object" &&
            error !== null &&
            "code" in error &&
            error.code === "P2034"
        ) {
            return errorResponse(
                "A concurrent stock operation occurred. Please retry. No partial changes were saved.",
                409
            );
        }

        return errorResponse(
            "Failed to approve stock verification.",
            500
        );
    }
}