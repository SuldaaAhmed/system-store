import { flagShortages } from "@/services/reservation-shortages";
import { activeHold } from "@/services/stock-calculation.service";
import { NextRequest, NextResponse } from "next/server";
import { generateReferenceNumber } from "@/lib/reference-number";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permission-guard";

function errorResponse(message: string, status = 400) {
    return NextResponse.json(
        {
            success: false,
            message,
        },
        { status }
    );
}

// ==========================================
// GET: RESERVATION LIST
// ==========================================

export async function GET(request: NextRequest) {
    try {
        const auth = await requirePermission(
            request,
            "reservations.read"
        );

        if (auth.response) return auth.response;

        const params = request.nextUrl.searchParams;

        const search = params.get("search")?.trim();
        const status = params.get("status");
        const startDate = params.get("startDate");
        const endDate = params.get("endDate");

        const pageValue = Number(params.get("page") ?? 1);
        const limitValue = Number(params.get("limit") ?? 10);

        const page =
            Number.isInteger(pageValue) && pageValue > 0
                ? pageValue
                : 1;

        const limit =
            Number.isInteger(limitValue) && limitValue > 0
                ? Math.min(limitValue, 100)
                : 10;

        const skip = (page - 1) * limit;

        const validStatuses = [
            "ACTIVE",
            "EXPIRED",
            "COMPLETED",
            "CANCELLED",
        ];

        if (status && !validStatuses.includes(status)) {
            return errorResponse("Invalid reservation status.");
        }

        const where: any = {};

        if (status === "ACTIVE") {
            where.AND = [activeHold()];
        } else if (status === "EXPIRED") {
            where.status = "ACTIVE";
            where.expiresAt = { lte: new Date() };
        } else if (status) {
            where.status = status;
        }

        if (search) {
            where.OR = [
                {
                    referenceNumber: {
                        contains: search,
                        mode: "insensitive",
                    },
                },
                {
                    customer: {
                        fullName: {
                            contains: search,
                            mode: "insensitive",
                        },
                    },
                },
                {
                    customer: {
                        phone: {
                            contains: search,
                            mode: "insensitive",
                        },
                    },
                },
            ];
        }

        if (startDate || endDate) {
            where.reservedAt = {};

            if (startDate) {
                const date = new Date(startDate);

                if (Number.isNaN(date.getTime())) {
                    return errorResponse("Invalid start date.");
                }

                where.reservedAt.gte = date;
            }

            if (endDate) {
                const date = new Date(endDate);

                if (Number.isNaN(date.getTime())) {
                    return errorResponse("Invalid end date.");
                }

                date.setHours(23, 59, 59, 999);
                where.reservedAt.lte = date;
            }
        }

        const [reservations, total] = await prisma.$transaction([
            prisma.reservation.findMany({
                where,
                skip,
                take: limit,
                orderBy: {
                    createdAt: "desc",
                },
                include: {
                    customer: {
                        select: {
                            id: true,
                            fullName: true,
                            phone: true,
                            customerType: true,
                        },
                    },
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
                    _count: {
                        select: {
                            items: true,
                        },
                    },
                },
            }),

            prisma.reservation.count({
                where,
            }),
        ]);

        return NextResponse.json({
            success: true,
            data: await flagShortages(reservations),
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
        console.error("GET RESERVATIONS ERROR:", error);

        return errorResponse(
            "Failed to retrieve reservations.",
            500
        );
    }
}

// ==========================================
// POST: CREATE RESERVATION
// ==========================================

export async function POST(request: NextRequest) {
    try {
        const auth = await requirePermission(
            request,
            "reservations.create"
        );

        if (auth.response) return auth.response;

        let body: any;

        try {
            body = await request.json();
        } catch {
            return errorResponse("Invalid JSON request body.");
        }

        if (!body || typeof body !== "object" || Array.isArray(body)) {
            return errorResponse("Invalid request body.");
        }

        const {
            customerId,
            reservedAt,
            expiresAt,
            note,
            items,
        } = body;

        // --------------------------------------
        // VALIDATION
        // --------------------------------------

        if (
            typeof customerId !== "string" ||
            !customerId.trim()
        ) {
            return errorResponse("Customer is required.");
        }

        if (!Array.isArray(items) || items.length === 0) {
            return errorResponse(
                "At least one product is required."
            );
        }

        if (
            note !== undefined &&
            note !== null &&
            typeof note !== "string"
        ) {
            return errorResponse("Note must be text or null.");
        }

        const reservationDate = reservedAt
            ? new Date(reservedAt)
            : new Date();

        if (Number.isNaN(reservationDate.getTime())) {
            return errorResponse("Invalid reservation date.");
        }

        let expirationDate: Date | null = null;

        if (expiresAt !== undefined && expiresAt !== null && expiresAt !== "") {
            expirationDate = new Date(expiresAt);

            if (Number.isNaN(expirationDate.getTime())) {
                return errorResponse("Invalid expiration date.");
            }

            if (expirationDate <= new Date() || expirationDate <= reservationDate) {
                return errorResponse(
                    "Expiration date must be after reservation date."
                );
            }
        }

        const productIds: string[] = [];

        for (const item of items) {
            if (
                !item ||
                typeof item.productId !== "string" ||
                !item.productId.trim()
            ) {
                return errorResponse(
                    "Every item must have a valid productId."
                );
            }

            const quantity = Number(item.quantity);

            if (!Number.isInteger(quantity) || quantity <= 0) {
                return errorResponse(
                    "Product quantity must be a positive whole number."
                );
            }

            productIds.push(item.productId.trim());
        }

        if (new Set(productIds).size !== productIds.length) {
            return errorResponse(
                "The same product cannot appear more than once in a reservation."
            );
        }

        // --------------------------------------
        // CREATE RESERVATION TRANSACTION
        // --------------------------------------

        const reservation = await prisma.$transaction(
            async (tx) => {
                // Customer must exist and be active.
                const customer = await tx.customer.findFirst({
                    where: {
                        id: customerId.trim(),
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

                // Retrieve active products and their inventory.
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

                // Calculate existing active reservations.
                const existingReservationItems =
                    await tx.reservationItem.findMany({
                        where: {
                            productId: {
                                in: productIds,
                            },
                            reservation: activeHold(),
                        },
                        select: {
                            productId: true,
                            quantity: true,
                        },
                    });

                const reservedQuantities = new Map<string, number>();

                for (const item of existingReservationItems) {
                    const previous =
                        reservedQuantities.get(item.productId) ?? 0;

                    reservedQuantities.set(
                        item.productId,
                        previous + item.quantity
                    );
                }

                const productMap = new Map(
                    products.map((product) => [
                        product.id,
                        product,
                    ])
                );

                // Validate available stock for every item.
                for (const item of items) {
                    const product = productMap.get(
                        item.productId.trim()
                    );

                    if (!product || !product.inventory) {
                        throw new Error("INVENTORY_NOT_FOUND");
                    }

                    const currentStock =
                        product.inventory.currentQuantity;

                    const alreadyReserved =
                        reservedQuantities.get(product.id) ?? 0;

                    const availableStock =
                        currentStock - alreadyReserved;

                    const requestedQuantity = Number(item.quantity);

                    if (requestedQuantity > availableStock) {
                        throw new Error(
                            `INSUFFICIENT_STOCK:${product.name}:` +
                            `${availableStock}`
                        );
                    }
                }

                // Create reservation.
                // IMPORTANT: Inventory is NOT deducted here.
                const referenceNumber = await generateReferenceNumber("RESERVATION", tx);
                const created = await tx.reservation.create({
                    data: {
                        referenceNumber,
                        customerId: customer.id,
                        status: "ACTIVE",
                        reservedAt: reservationDate,
                        expiresAt: expirationDate,
                        note: note?.trim() || null,
                        createdById: auth.user!.id,
                        items: {
                            create: items.map((item: any) => ({
                                productId: item.productId.trim(),
                                quantity: Number(item.quantity),
                            })),
                        },
                    },
                    include: {
                        customer: {
                            select: {
                                id: true,
                                fullName: true,
                                phone: true,
                            },
                        },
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

                // Activity log.
                await tx.activityLog.create({
                    data: {
                        userId: auth.user!.id,
                        action: "CREATE",
                        module: "RESERVATION",
                        description:
                            `Created reservation ${referenceNumber} for customer ${customer.fullName}.`,
                        referenceType: "RESERVATION",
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
                message: "Reservation created successfully.",
                data: reservation,
            },
            { status: 201 }
        );
    } catch (error) {
        console.error("CREATE RESERVATION ERROR:", error);

        if (error instanceof Error) {
            if (error.message === "CUSTOMER_NOT_FOUND") {
                return errorResponse(
                    "Customer not found or inactive.",
                    404
                );
            }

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

            if (error.message.startsWith("INSUFFICIENT_STOCK:")) {
                const parts = error.message.split(":");

                return errorResponse(
                    `Insufficient available stock for ${parts[1]}. Available quantity: ${parts[2]}.`,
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
                "Another stock reservation operation occurred at the same time. Please retry.",
                409
            );
        }

        return errorResponse(
            "Failed to create reservation.",
            500
        );
    }
}