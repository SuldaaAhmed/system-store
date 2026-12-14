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
// GET: VERIFICATION DETAILS
// ==========================================

export async function GET(
    request: NextRequest,
    { params }: RouteContext
) {
    try {
        const auth = await requirePermission(
            request,
            "stock_verification.read"
        );

        if (auth.response) return auth.response;

        const { id } = await params;

        const verification = await prisma.stockVerification.findUnique({
            where: { id },
            include: {
                items: {
                    include: {
                        product: {
                            include: {
                                category: true,
                                inventory: true,
                            },
                        },
                    },
                    orderBy: {
                        createdAt: "asc",
                    },
                },
                createdBy: {
                    select: {
                        id: true,
                        name: true,
                        username: true,
                    },
                },
                reviewedBy: {
                    select: {
                        id: true,
                        name: true,
                        username: true,
                    },
                },
                approvedBy: {
                    select: {
                        id: true,
                        name: true,
                        username: true,
                    },
                },
            },
        });

        if (!verification) {
            return errorResponse(
                "Stock verification not found.",
                404
            );
        }

        return NextResponse.json({
            success: true,
            data: verification,
        });
    } catch (error) {
        console.error("GET VERIFICATION DETAILS ERROR:", error);

        return errorResponse(
            "Failed to retrieve stock verification.",
            500
        );
    }
}

// ==========================================
// PATCH: UPDATE DRAFT VERIFICATION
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

        let body: any;

        try {
            body = await request.json();
        } catch {
            return errorResponse("Invalid JSON request body.");
        }

        if (!body || typeof body !== "object" || Array.isArray(body)) {
            return errorResponse("Invalid request body.");
        }

        const allowedFields = [
            "note",
            "verificationDate",
            "items",
        ];

        const suppliedFields = Object.keys(body);

        if (
            suppliedFields.length === 0 ||
            suppliedFields.some((field) => !allowedFields.includes(field))
        ) {
            return errorResponse(
                "Provide valid fields: note, verificationDate or items."
            );
        }

        if (
            body.note !== undefined &&
            body.note !== null &&
            typeof body.note !== "string"
        ) {
            return errorResponse("Note must be text or null.");
        }

        let verificationDate: Date | undefined;

        if (body.verificationDate !== undefined) {
            verificationDate = new Date(body.verificationDate);

            if (Number.isNaN(verificationDate.getTime())) {
                return errorResponse("Invalid verification date.");
            }
        }

        if (body.items !== undefined) {
            if (!Array.isArray(body.items) || body.items.length === 0) {
                return errorResponse(
                    "Items must be a non-empty array."
                );
            }

            const productIds = body.items.map(
                (item: any) => item?.productId
            );

            if (
                productIds.some(
                    (productId: unknown) =>
                        typeof productId !== "string" ||
                        !productId.trim()
                )
            ) {
                return errorResponse(
                    "Every item must have a valid productId."
                );
            }

            if (new Set(productIds).size !== productIds.length) {
                return errorResponse(
                    "Duplicate products are not allowed."
                );
            }

            for (const item of body.items) {
                if (
                    !Number.isInteger(item.physicalQuantity) || item.physicalQuantity > 2147483647 ||
                    Number(item.physicalQuantity) < 0
                ) {
                    return errorResponse(
                        "Physical quantity must be a non-negative whole number."
                    );
                }

                if (
                    item.note !== undefined &&
                    item.note !== null &&
                    typeof item.note !== "string"
                ) {
                    return errorResponse(
                        "Item note must be text or null."
                    );
                }
            }
        }

        const updated = await prisma.$transaction(
            async (tx) => {
                const existing =
                    await tx.stockVerification.findUnique({
                        where: { id },
                        include: {
                            items: true,
                        },
                    });

                if (!existing) {
                    throw new Error("VERIFICATION_NOT_FOUND");
                }

                if (existing.status !== "DRAFT") {
                    throw new Error("VERIFICATION_NOT_DRAFT");
                }

                const updateData: {
                    note?: string | null;
                    verificationDate?: Date;
                } = {};

                if (body.note !== undefined) {
                    updateData.note = body.note?.trim() || null;
                }

                if (verificationDate) {
                    updateData.verificationDate = verificationDate;
                }

                // Update existing verification item quantities.
                if (body.items !== undefined) {
                    const existingProductIds = existing.items
                        .map((item) => item.productId)
                        .sort();

                    const submittedProductIds = body.items
                        .map((item: any) => item.productId.trim())
                        .sort();

                    // Do not add or remove products in this endpoint.
                    if (
                        JSON.stringify(existingProductIds) !==
                        JSON.stringify(submittedProductIds)
                    ) {
                        throw new Error("PRODUCT_LIST_CHANGED");
                    }

                    for (const item of body.items) {
                        const productId = item.productId.trim();

                        const existingItem = existing.items.find(
                            (record) => record.productId === productId
                        );

                        if (!existingItem) {
                            throw new Error("PRODUCT_LIST_CHANGED");
                        }

                        await tx.stockVerificationItem.update({
                            where: {
                                id: existingItem.id,
                            },
                            data: {
                                physicalQuantity: Number(
                                    item.physicalQuantity
                                ),
                                difference:
                                    Number(item.physicalQuantity) -
                                    existingItem.systemQuantity,
                                note: item.note?.trim() || null,
                            },
                        });
                    }
                }

                const record = await tx.stockVerification.update({
                    where: { id },
                    data: updateData,
                    include: {
                        items: {
                            include: {
                                product: {
                                    include: {
                                        category: true,
                                        inventory: true,
                                    },
                                },
                            },
                        },
                        createdBy: {
                            select: {
                                id: true,
                                name: true,
                                username: true,
                            },
                        },
                    },
                });

                await tx.activityLog.create({
                    data: {
                        userId: auth.user!.id,
                        action: "UPDATE",
                        module: "STOCK_VERIFICATION",
                        description:
                            `Updated draft stock verification ${existing.referenceNumber}.`,
                        referenceType: "STOCK_VERIFICATION",
                        referenceId: id,
                    },
                });

                return record;
            },
            {
                isolationLevel: "Serializable",
            }
        );

        return NextResponse.json({
            success: true,
            message: "Stock verification draft updated successfully.",
            data: updated,
        });
    } catch (error) {
        console.error("UPDATE VERIFICATION ERROR:", error);

        if (error instanceof Error) {
            if (error.message === "VERIFICATION_NOT_FOUND") {
                return errorResponse(
                    "Stock verification not found.",
                    404
                );
            }

            if (error.message === "VERIFICATION_NOT_DRAFT") {
                return errorResponse(
                    "Only draft verifications can be updated.",
                    409
                );
            }

            if (error.message === "PRODUCT_LIST_CHANGED") {
                return errorResponse(
                    "The product list cannot be changed here. Create a new verification if products need to be added or removed.",
                    400
                );
            }
        }

        return errorResponse(
            "Failed to update stock verification.",
            500
        );
    }
}