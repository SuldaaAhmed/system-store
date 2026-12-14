import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permission-guard";

// ==========================================
// HELPERS
// ==========================================

function errorResponse(message: string, status = 400) {
    return NextResponse.json(
        {
            success: false,
            message,
        },
        { status }
    );
}

function getPagination(request: NextRequest) {
    const pageValue = Number(
        request.nextUrl.searchParams.get("page") ?? 1
    );

    const limitValue = Number(
        request.nextUrl.searchParams.get("limit") ?? 10
    );

    const page =
        Number.isInteger(pageValue) && pageValue > 0
            ? pageValue
            : 1;

    const limit =
        Number.isInteger(limitValue) && limitValue > 0
            ? Math.min(limitValue, 100)
            : 10;

    return {
        page,
        limit,
        skip: (page - 1) * limit,
    };
}

// ==========================================
// GET: STOCK VERIFICATION LIST
// ==========================================

export async function GET(request: NextRequest) {
    try {
        const auth = await requirePermission(
            request,
            "stock_verification.read"
        );

        if (auth.response) return auth.response;

        const searchParams = request.nextUrl.searchParams;

        const search = searchParams.get("search")?.trim();
        const status = searchParams.get("status");
        const startDate = searchParams.get("startDate");
        const endDate = searchParams.get("endDate");

        const { page, limit, skip } = getPagination(request);

        const validStatuses = [
            "DRAFT",
            "REVIEWED",
            "APPROVED",
            "CANCELLED",
        ];

        if (status && !validStatuses.includes(status)) {
            return errorResponse("Invalid verification status.");
        }

        const where: any = {};

        if (status) {
            where.status = status;
        }

        if (search) {
            where.OR = [
                { items: { some: { product: { name: { contains: search, mode: "insensitive" } } } } },
                {
                    referenceNumber: {
                        contains: search,
                        mode: "insensitive",
                    },
                },
                {
                    note: {
                        contains: search,
                        mode: "insensitive",
                    },
                },
                {
                    createdBy: {
                        name: {
                            contains: search,
                            mode: "insensitive",
                        },
                    },
                },
            ];
        }

        if (startDate || endDate) {
            where.verificationDate = {};

            if (startDate) {
                const date = new Date(startDate);

                if (Number.isNaN(date.getTime())) {
                    return errorResponse("Invalid start date.");
                }

                where.verificationDate.gte = date;
            }

            if (endDate) {
                const date = new Date(endDate);

                if (Number.isNaN(date.getTime())) {
                    return errorResponse("Invalid end date.");
                }

                date.setHours(23, 59, 59, 999);
                where.verificationDate.lte = date;
            }
        }

        const [records, total] = await prisma.$transaction([
            prisma.stockVerification.findMany({
                where,
                skip,
                take: limit,
                orderBy: {
                    createdAt: "desc",
                },
                include: {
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
                    items: { include: { product: { select: { name: true, unit: true } } } },
                    _count: {
                        select: {
                            items: true,
                        },
                    },
                },
            }),

            prisma.stockVerification.count({
                where,
            }),
        ]);

        return NextResponse.json({
            success: true,
            data: records,
            pagination: {
                total,
                page,
                limit,
                totalPages: Math.ceil(total / limit),
                hasNextPage: page * limit < total,
                hasPreviousPage: page > 1,
            },
        });
    } catch (error) {
        console.error("GET STOCK VERIFICATION ERROR:", error);

        return errorResponse(
            "Failed to retrieve stock verification records.",
            500
        );
    }
}

// ==========================================
// POST: CREATE STOCK VERIFICATION
// ==========================================

export async function POST(request: NextRequest) {
    try {
        const auth = await requirePermission(
            request,
            "stock_verification.create"
        );

        if (auth.response) return auth.response;

        let body: any;

        try {
            body = await request.json();
        } catch {
            return errorResponse("Invalid JSON request body.");
        }

        const {
            verificationDate,
            note,
            items,
        } = body ?? {};

        // --------------------------------------
        // VALIDATION
        // --------------------------------------

        if (!Array.isArray(items) || items.length === 0) {
            return errorResponse(
                "At least one product is required for verification."
            );
        }

        if (note !== undefined && note !== null && typeof note !== "string") {
            return errorResponse("Note must be text or null.");
        }

        const date = verificationDate
            ? new Date(verificationDate)
            : new Date();

        if (Number.isNaN(date.getTime())) {
            return errorResponse("Invalid verification date.");
        }

        const productIds: string[] = [];

        for (const item of items) {
            if (
                !item ||
                typeof item.productId !== "string" ||
                !item.productId.trim()
            ) {
                return errorResponse("Every item must have a valid productId.");
            }

            const physicalQuantity = item.physicalQuantity;

            if (
                !Number.isInteger(physicalQuantity) ||
                physicalQuantity < 0 || physicalQuantity > 2147483647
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

            productIds.push(item.productId.trim());
        }

        // Prevent duplicate products in one verification.
        if (new Set(productIds).size !== productIds.length) {
            return errorResponse(
                "A product cannot appear more than once in the same verification."
            );
        }

        const referenceNumber =
            `SV-${Date.now()}-${randomUUID()
                .slice(0, 8)
                .toUpperCase()}`;

        // --------------------------------------
        // DATABASE TRANSACTION
        // --------------------------------------

        const verification = await prisma.$transaction(
            async (tx) => {
                // Get active products and their current inventory.
                const products = await tx.product.findMany({
                    where: {
                        id: {
                            in: productIds,
                        },
                        status: "ACTIVE",
                    },
                    select: {
                        id: true,
                        name: true,
                        inventory: {
                            select: {
                                currentQuantity: true,
                            },
                        },
                    },
                });

                if (products.length !== productIds.length) {
                    throw new Error("INVALID_PRODUCTS");
                }

                const productMap = new Map(
                    products.map((product) => [
                        product.id,
                        product,
                    ])
                );

                // Snapshot system quantity at verification creation.
                const verificationItems = items.map((item: any) => {
                    const product = productMap.get(item.productId.trim());

                    if (!product || !product.inventory) {
                        throw new Error("INVENTORY_NOT_FOUND");
                    }

                    const systemQuantity =
                        product.inventory.currentQuantity;

                    const physicalQuantity =
                        Number(item.physicalQuantity);

                    return {
                        productId: product.id,
                        systemQuantity,
                        physicalQuantity,
                        difference:
                            physicalQuantity - systemQuantity,
                        note: item.note?.trim() || null,
                    };
                });

                const created = await tx.stockVerification.create({
                    data: {
                        referenceNumber,
                        status: "DRAFT",
                        verificationDate: date,
                        note: note?.trim() || null,
                        createdById: auth.user!.id,
                        items: {
                            create: verificationItems,
                        },
                    },
                    include: {
                        items: {
                            include: {
                                product: {
                                    include: {
                                        category: true,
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

                // Activity log
                await tx.activityLog.create({
                    data: {
                        userId: auth.user!.id,
                        action: "CREATE",
                        module: "STOCK_VERIFICATION",
                        description:
                            `Created stock verification ${referenceNumber} with ${verificationItems.length} products.`,
                        referenceType: "STOCK_VERIFICATION",
                        referenceId: created.id,
                    },
                });

                return created;
            },
            {
                isolationLevel: "Serializable",
            }
        );

        return NextResponse.json(
            {
                success: true,
                message: "Stock verification created successfully.",
                data: verification,
            },
            { status: 201 }
        );
    } catch (error) {
        console.error("CREATE STOCK VERIFICATION ERROR:", error);

        if (error instanceof Error) {
            if (error.message === "INVALID_PRODUCTS") {
                return errorResponse(
                    "One or more products do not exist or are inactive.",
                    400
                );
            }

            if (error.message === "INVENTORY_NOT_FOUND") {
                return errorResponse(
                    "Inventory record not found for one or more products.",
                    404
                );
            }
        }

        return errorResponse(
            "Failed to create stock verification.",
            500
        );
    }
}