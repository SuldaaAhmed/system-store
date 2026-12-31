
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permission-guard";
import { Prisma } from "@prisma/client";
import { customerNameScore } from "@/services/customer-name-search";

// ==========================================
// GET ALL CUSTOMERS
// ==========================================

export async function GET(request: NextRequest) {
  try {
    const auth = await requirePermission(request, "customers.read");
    if (auth.response) return auth.response;

    const { searchParams } = new URL(request.url);

    const search = searchParams.get("search")?.trim() || "";
    if (search.length > 160) return NextResponse.json({ success: false, message: "Search must be at most 160 characters." }, { status: 400 });
    const status = searchParams.get("status");
    const customerType = searchParams.get("customerType");

    const page = Math.max(
      1,
      Number.parseInt(searchParams.get("page") || "1", 10) || 1
    );

    const limit = Math.min(
      100,
      Math.max(
        1,
        Number.parseInt(searchParams.get("limit") || "10", 10) || 10
      )
    );

    const skip = (page - 1) * limit;

    const where: Prisma.CustomerWhereInput = {};

    if (search) {
      where.OR = [
        {
          fullName: {
            contains: search,
            mode: "insensitive",
          },
        },
        {
          phone: {
            contains: search,
          },
        },
        {
          email: {
            contains: search,
            mode: "insensitive",
          },
        },
        {
          city: {
            contains: search,
            mode: "insensitive",
          },
        },
      ];
    }

    if (status === "ACTIVE" || status === "INACTIVE") {
      where.status = status;
    }

    if (
      customerType === "INDIVIDUAL" ||
      customerType === "BUSINESS"
    ) {
      where.customerType = customerType;
    }

    let rankedIds: string[] | null = null;
    if (search) {
      const { OR, ...filters } = where;
      const [names, contacts] = await Promise.all([
        prisma.customer.findMany({ where: filters, select: { id: true, fullName: true } }),
        prisma.customer.findMany({ where: { ...filters, OR: OR?.slice(1) }, select: { id: true } }),
      ]);
      const direct = new Set(contacts.map(customer => customer.id));
      rankedIds = names.map(customer => ({
        ...customer,
        score: Math.max(customerNameScore(search, customer.fullName), direct.has(customer.id) ? 85 : 0),
      })).filter(customer => customer.score > 0)
        .sort((a, b) => b.score - a.score || a.fullName.localeCompare(b.fullName) || a.id.localeCompare(b.id))
        .map(customer => customer.id);
      delete where.OR;
      where.id = { in: rankedIds };
    }
    const [customers, total] = await prisma.$transaction([
      prisma.customer.findMany({
        where: rankedIds ? { ...where, id: { in: rankedIds.slice(skip, skip + limit) } } : where,
        skip: rankedIds ? undefined : skip,
        take: limit,
        orderBy: {
          registrationDate: "desc",
        },
        select: {
          id: true,
          fullName: true,
          phone: true,
          email: true,
          address: true,
          city: true,
          customerType: true,
          status: true,
          registrationDate: true,
          notes: true,
          createdAt: true,
          updatedAt: true,

          // Latest customer stock-out order
          stockOuts: {
            where: {
              type: "CUSTOMER",
            },
            orderBy: {
              date: "desc",
            },
            take: 1,
            select: {
              date: true,
            },
          },

          _count: {
            select: {
              stockIns: true,
              stockOuts: true,
            },
          },
        },
      }),

      prisma.customer.count({ where }),
    ]);

    if (rankedIds) {
      const rank = new Map(rankedIds.map((id, index) => [id, index]));
      customers.sort((a, b) => rank.get(a.id)! - rank.get(b.id)!);
    }
    return NextResponse.json({
      success: true,
      message: "Customers retrieved successfully.",
      data: customers.map((customer) => ({
        ...customer,
        stockInRecordsCount: customer._count.stockIns,
        stockOutRecordsCount: customer._count.stockOuts,
        lastOrderAt: customer.stockOuts[0]?.date ?? null,
        _count: undefined,
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("GET CUSTOMERS ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to retrieve customers.",
      },
      { status: 500 }
    );
  }
}

// ==========================================
// CREATE CUSTOMER
// ==========================================

function customerContactConflict(
  details: Partial<Record<"phone" | "email", string[]>>
) {
  return NextResponse.json(
    {
      success: false,
      code: "CUSTOMER_CONTACT_CONFLICT",
      message:
        details.phone && details.email
          ? "The phone number and email address are already in use."
          : (details.phone ?? details.email)?.[0] ??
            "A customer with this phone or email already exists.",
      details,
    },
    { status: 409 }
  );
}

async function findCustomerContactConflict(
  phone: string,
  email: string | null
) {
  const [matches] = await prisma.$queryRaw<
    { phone: boolean; email: boolean }[]
  >`
    SELECT
      EXISTS (
        SELECT 1 FROM "customers" WHERE "phone" = ${phone}
      ) AS "phone",
      EXISTS (
        SELECT 1
        FROM "customers"
        WHERE LOWER("email") = LOWER(${email}::text)
      ) AS "email"
  `;

  if (!matches.phone && !matches.email) return null;

  return customerContactConflict({
    ...(matches.phone && {
      phone: ["This phone number is already in use."],
    }),
    ...(matches.email && {
      email: ["This email address is already in use."],
    }),
  });
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requirePermission(request, "customers.create");
    if (auth.response) return auth.response;

    const body = await request.json().catch(() => null);

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json(
        {
          success: false,
          message: "Provide valid customer details.",
        },
        { status: 400 }
      );
    }

    if (body.email != null && typeof body.email !== "string") {
      return NextResponse.json(
        {
          success: false,
          message: "Email must be text or null.",
        },
        { status: 400 }
      );
    }

    const fullName =
      typeof body.fullName === "string" ? body.fullName.trim() : "";

    const phone =
      typeof body.phone === "string" ? body.phone.trim() : "";

    const email =
      typeof body.email === "string" && body.email.trim()
        ? body.email.trim().toLowerCase()
        : null;

    const address =
      typeof body.address === "string" && body.address.trim()
        ? body.address.trim()
        : null;

    const city =
      typeof body.city === "string" && body.city.trim()
        ? body.city.trim()
        : null;

    const notes =
      typeof body.notes === "string" && body.notes.trim()
        ? body.notes.trim()
        : null;

    const customerType = body.customerType ?? "INDIVIDUAL";

    if (!fullName || !phone) {
      return NextResponse.json(
        {
          success: false,
          message: "Full name and phone are required.",
        },
        { status: 400 }
      );
    }

    if (fullName.length > 150) {
      return NextResponse.json(
        {
          success: false,
          message: "Full name must not exceed 150 characters.",
        },
        { status: 400 }
      );
    }

    if (phone.length > 30) {
      return NextResponse.json(
        {
          success: false,
          message: "Phone must not exceed 30 characters.",
        },
        { status: 400 }
      );
    }

    if (email && email.length > 254) {
      return NextResponse.json(
        {
          success: false,
          message: "Email must not exceed 254 characters.",
        },
        { status: 400 }
      );
    }

    if (
      email &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Please provide a valid email address.",
        },
        { status: 400 }
      );
    }

    if (!["INDIVIDUAL", "BUSINESS"].includes(customerType)) {
      return NextResponse.json(
        {
          success: false,
          message: "Customer type must be INDIVIDUAL or BUSINESS.",
        },
        { status: 400 }
      );
    }

    if (address && address.length > 2000) {
      return NextResponse.json(
        {
          success: false,
          message: "Address is too long.",
        },
        { status: 400 }
      );
    }

    if (city && city.length > 100) {
      return NextResponse.json(
        {
          success: false,
          message: "City must not exceed 100 characters.",
        },
        { status: 400 }
      );
    }

    if (notes && notes.length > 5000) {
      return NextResponse.json(
        {
          success: false,
          message: "Notes must not exceed 5000 characters.",
        },
        { status: 400 }
      );
    }

    const conflict = await findCustomerContactConflict(phone, email);
    if (conflict) return conflict;

    const customer = await prisma.customer
      .create({
        data: {
          fullName,
          phone,
          email,
          address,
          city,
          customerType,
          notes,
          status: "ACTIVE",
        },
        select: {
          id: true,
          fullName: true,
          phone: true,
          email: true,
          address: true,
          city: true,
          customerType: true,
          status: true,
          registrationDate: true,
          notes: true,
          createdAt: true,
          updatedAt: true,
        },
      })
      .catch(async (error: unknown) => {
        if (
          !(
            error instanceof Prisma.PrismaClientKnownRequestError
          ) ||
          error.code !== "P2002"
        ) {
          throw error;
        }

        return (
          (await findCustomerContactConflict(phone, email)) ??
          customerContactConflict({})
        );
      });

    if (customer instanceof NextResponse) return customer;

    return NextResponse.json(
      {
        success: true,
        message: "Customer created successfully.",
        data: customer,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("CREATE CUSTOMER ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to create customer.",
      },
      { status: 500 }
    );
  }
}
