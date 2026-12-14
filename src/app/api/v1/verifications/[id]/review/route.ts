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
// PATCH: REVIEW VERIFICATION
// ==========================================

export async function PATCH(
    request: NextRequest,
    { params }: RouteContext
) {
    try {
        const auth = await requirePermission(
            request,
            "stock_verification.update"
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

                if (verification.status !== "DRAFT") {
                    throw new Error("INVALID_VERIFICATION_STATUS");
                }

                if (verification.items.length === 0) {
                    throw new Error("NO_VERIFICATION_ITEMS");
                }

                // Check whether inventory has changed since snapshot.
                const conflicts: string[] = [];

                for (const item of verification.items) {
                    const currentQuantity =
                        item.product.inventory?.currentQuantity;

                    if (
                        currentQuantity === undefined ||
                        currentQuantity !== item.systemQuantity
                    ) {
                        conflicts.push(item.product.name);
                    }
                }

                if (conflicts.length > 0) {
                    throw new Error(
                        `INVENTORY_CHANGED:${conflicts.join(", ")}`
                    );
                }

                const reviewedAt = new Date();

                const updated =
                    await tx.stockVerification.updateMany({
                        where: {
                            id,
                            status: "DRAFT",
                        },
                        data: {
                            status: "REVIEWED",
                            reviewedById: auth.user!.id,
                            reviewedAt,
                        },
                    });

                if (updated.count !== 1) {
                    throw new Error("INVALID_VERIFICATION_STATUS");
                }

                await tx.activityLog.create({
                    data: {
                        userId: auth.user!.id,
                        action: "STATUS_CHANGE",
                        module: "STOCK_VERIFICATION",
                        description:
                            `Reviewed stock verification ${verification.referenceNumber}.`,
                        referenceType: "STOCK_VERIFICATION",
                        referenceId: id,
                        oldData: {
                            status: "DRAFT",
                        },
                        newData: {
                            status: "REVIEWED",
                            reviewedAt: reviewedAt.toISOString(),
                        },
                    },
                });

                return tx.stockVerification.findUniqueOrThrow({
                    where: { id },
                    include: {
                        items: {
                            include: {
                                product: true,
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
                "Stock verification reviewed successfully. It is now ready for approval.",
            data: result,
        });
    } catch (error) {
        console.error("REVIEW VERIFICATION ERROR:", error);

        if (error instanceof Error) {
            if (error.message === "VERIFICATION_NOT_FOUND") {
                return errorResponse(
                    "Stock verification not found.",
                    404
                );
            }

            if (error.message === "INVALID_VERIFICATION_STATUS") {
                return errorResponse(
                    "Only draft verifications can be reviewed.",
                    409
                );
            }

            if (error.message === "NO_VERIFICATION_ITEMS") {
                return errorResponse(
                    "This verification has no products.",
                    400
                );
            }

            if (error.message.startsWith("INVENTORY_CHANGED:")) {
                const products = error.message.replace(
                    "INVENTORY_CHANGED:",
                    ""
                );

                return errorResponse(
                    `Inventory has changed for these products: ${products}. Create a new verification with current quantities.`,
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
                "A concurrent stock operation occurred. Please retry the review.",
                409
            );
        }

        return errorResponse(
            "Failed to review stock verification.",
            500
        );
    }
}