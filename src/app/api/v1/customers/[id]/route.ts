
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permission-guard";
import { Prisma } from "@prisma/client";

type RouteContext = {
  params: Promise<{ id: string }>;
};

// ==========================================
// GET SINGLE CUSTOMER
// ==========================================

export async function GET(
  request: NextRequest,
  { params }: RouteContext
) {
  try {
    const auth = await requirePermission(request, "customers.read");
    if (auth.response) return auth.response;

    const { id } = await params;

    const customer = await prisma.customer.findUnique({
      where: { id },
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
    });

    if (!customer) {
      return NextResponse.json(
        {
          success: false,
          message: "Customer not found.",
        },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Customer retrieved successfully.",
      data: {
        ...customer,
        stockInRecordsCount: customer._count.stockIns,
        stockOutRecordsCount: customer._count.stockOuts,
        lastOrderAt: customer.stockOuts[0]?.date ?? null,
        _count: undefined,
      },
    });
  } catch (error) {
    console.error("GET SINGLE CUSTOMER ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to retrieve customer.",
      },
      { status: 500 }
    );
  }
}

// ==========================================
// UPDATE CUSTOMER
// ==========================================

export async function PATCH(
  request: NextRequest,
  { params }: RouteContext
) {
  try {
    const auth = await requirePermission(request, "customers.update");
    if (auth.response) return auth.response;

    const { id } = await params;
    const body = await request.json();

    const existingCustomer = await prisma.customer.findUnique({
      where: { id },
    });

    if (!existingCustomer) {
      return NextResponse.json(
        {
          success: false,
          message: "Customer not found.",
        },
        { status: 404 }
      );
    }

    const data: Prisma.CustomerUpdateInput = {};

    // Full name
    if (body.fullName !== undefined) {
      if (typeof body.fullName !== "string") {
        return NextResponse.json(
          {
            success: false,
            message: "Full name must be text.",
          },
          { status: 400 }
        );
      }

      const fullName = body.fullName.trim();

      if (!fullName || fullName.length > 150) {
        return NextResponse.json(
          {
            success: false,
            message:
              "Full name is required and must not exceed 150 characters.",
          },
          { status: 400 }
        );
      }

      data.fullName = fullName;
    }

    // Phone
    if (body.phone !== undefined) {
      if (typeof body.phone !== "string") {
        return NextResponse.json(
          {
            success: false,
            message: "Phone must be text.",
          },
          { status: 400 }
        );
      }

      const phone = body.phone.trim();

      if (!phone || phone.length > 30) {
        return NextResponse.json(
          {
            success: false,
            message: "Phone is required and must not exceed 30 characters.",
          },
          { status: 400 }
        );
      }

      data.phone = phone;
    }

    // Email
    if (body.email !== undefined) {
      if (
        body.email !== null &&
        typeof body.email !== "string"
      ) {
        return NextResponse.json(
          {
            success: false,
            message: "Email must be text or null.",
          },
          { status: 400 }
        );
      }

      const email =
        typeof body.email === "string" && body.email.trim()
          ? body.email.trim().toLowerCase()
          : null;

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

      data.email = email;
    }

    // Address
    if (body.address !== undefined) {
      if (
        body.address !== null &&
        typeof body.address !== "string"
      ) {
        return NextResponse.json(
          {
            success: false,
            message: "Address must be text or null.",
          },
          { status: 400 }
        );
      }

      const address =
        typeof body.address === "string"
          ? body.address.trim()
          : null;

      if (address && address.length > 2000) {
        return NextResponse.json(
          {
            success: false,
            message: "Address is too long.",
          },
          { status: 400 }
        );
      }

      data.address = address || null;
    }

    // City
    if (body.city !== undefined) {
      if (
        body.city !== null &&
        typeof body.city !== "string"
      ) {
        return NextResponse.json(
          {
            success: false,
            message: "City must be text or null.",
          },
          { status: 400 }
        );
      }

      const city =
        typeof body.city === "string"
          ? body.city.trim()
          : null;

      if (city && city.length > 100) {
        return NextResponse.json(
          {
            success: false,
            message: "City must not exceed 100 characters.",
          },
          { status: 400 }
        );
      }

      data.city = city || null;
    }

    // Notes
    if (body.notes !== undefined) {
      if (
        body.notes !== null &&
        typeof body.notes !== "string"
      ) {
        return NextResponse.json(
          {
            success: false,
            message: "Notes must be text or null.",
          },
          { status: 400 }
        );
      }

      const notes =
        typeof body.notes === "string"
          ? body.notes.trim()
          : null;

      if (notes && notes.length > 5000) {
        return NextResponse.json(
          {
            success: false,
            message: "Notes must not exceed 5000 characters.",
          },
          { status: 400 }
        );
      }

      data.notes = notes || null;
    }

    // Customer type
    if (body.customerType !== undefined) {
      if (
        !["INDIVIDUAL", "BUSINESS"].includes(body.customerType)
      ) {
        return NextResponse.json(
          {
            success: false,
            message: "Customer type must be INDIVIDUAL or BUSINESS.",
          },
          { status: 400 }
        );
      }

      data.customerType = body.customerType;
    }

    // Status
    if (body.status !== undefined) {
      if (!["ACTIVE", "INACTIVE"].includes(body.status)) {
        return NextResponse.json(
          {
            success: false,
            message: "Status must be ACTIVE or INACTIVE.",
          },
          { status: 400 }
        );
      }

      data.status = body.status;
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

    // Check duplicate phone or email
    const duplicateConditions: Prisma.CustomerWhereInput[] = [];

    if (data.phone !== undefined) {
      duplicateConditions.push({
        phone: data.phone as string,
      });
    }

    if (data.email !== undefined && data.email !== null) {
      duplicateConditions.push({
        email: {
          equals: data.email as string,
          mode: "insensitive",
        },
      });
    }

    if (duplicateConditions.length > 0) {
      const duplicateCustomer = await prisma.customer.findFirst({
        where: {
          id: { not: id },
          OR: duplicateConditions,
        },
        select: { id: true },
      });

      if (duplicateCustomer) {
        return NextResponse.json(
          {
            success: false,
            message:
              "Another customer already uses this phone or email.",
          },
          { status: 409 }
        );
      }
    }

    const updatedCustomer = await prisma.customer.update({
      where: { id },
      data,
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
    });

    return NextResponse.json({
      success: true,
      message: "Customer updated successfully.",
      data: updatedCustomer,
    });
  } catch (error) {
    console.error("UPDATE CUSTOMER ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to update customer.",
      },
      { status: 500 }
    );
  }
}

// ==========================================
// DEACTIVATE CUSTOMER
// ==========================================

export async function DELETE(
  request: NextRequest,
  { params }: RouteContext
) {
  try {
    const auth = await requirePermission(request, "customers.delete");
    if (auth.response) return auth.response;

    const { id } = await params;

    const customer = await prisma.customer.findUnique({
      where: { id },
      select: {
        id: true,
        fullName: true,
        status: true,
      },
    });

    if (!customer) {
      return NextResponse.json(
        {
          success: false,
          message: "Customer not found.",
        },
        { status: 404 }
      );
    }

    if (customer.status === "INACTIVE") {
      return NextResponse.json(
        {
          success: false,
          message: "Customer is already inactive.",
        },
        { status: 409 }
      );
    }

    const updatedCustomer = await prisma.customer.update({
      where: { id },
      data: {
        status: "INACTIVE",
      },
      select: {
        id: true,
        fullName: true,
        phone: true,
        status: true,
        updatedAt: true,
      },
    });

    return NextResponse.json({
      success: true,
      message: "Customer deactivated successfully.",
      data: updatedCustomer,
    });
  } catch (error) {
    console.error("DEACTIVATE CUSTOMER ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to deactivate customer.",
      },
      { status: 500 }
    );
  }
}
