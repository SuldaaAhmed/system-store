import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { resolvePermissionKeys } from "@/lib/role-permission";
import { createActivityLog } from "@/services/activity-log.service";
import { requirePermission } from "@/lib/permission-guard";
import { Prisma } from "@prisma/client";

// ==========================================
// GET ALL ROLES
// ==========================================

export async function GET(request: NextRequest) {
  try {
    const auth = await requirePermission(request, "roles.read");

    if (auth.response) return auth.response;

    const { searchParams } = new URL(request.url);

    const search = searchParams.get("search")?.trim() || "";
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

    const where: Prisma.RoleWhereInput = search
      ? {
          OR: [
            {
              name: {
                contains: search,
                mode: "insensitive",
              },
            },
            {
              description: {
                contains: search,
                mode: "insensitive",
              },
            },
          ],
        }
      : {};

    const [roles, total] = await prisma.$transaction([
      prisma.role.findMany({
        where,
        skip,
        take: limit,
        orderBy: {
          createdAt: "desc",
        },
        include: {
          _count: {
            select: {
              users: true,
              permissions: true,
            },
          },
          permissions: {
            include: {
              permission: {
                select: {
                  id: true,
                  key: true,
                  module: true,
                  action: true,
                  description: true,
                },
              },
            },
            orderBy: {
              permission: {
                module: "asc",
              },
            },
          },
        },
      }),
      prisma.role.count({ where }),
    ]);

    return NextResponse.json({
      success: true,
      message: "Roles retrieved successfully.",
      data: roles.map((role) => ({
        id: role.id,
        name: role.name,
        description: role.description,
        isSystem: role.isSystem,
        status: role.status,
        usersCount: role._count.users,
        permissionsCount: role._count.permissions,
        permissions: role.permissions.map((item) => item.permission),
        createdAt: role.createdAt,
        updatedAt: role.updatedAt,
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("GET ROLES ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to retrieve roles.",
      },
      { status: 500 }
    );
  }
}

// ==========================================
// CREATE NEW ROLE
// ==========================================

export async function POST(request: NextRequest) {
  try {
    const auth = await requirePermission(request, "roles.create", { superAdminOnly: true });

    if (auth.response) return auth.response;

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ success: false, message: "Invalid role data." }, { status: 400 });
    }

    const name =
      typeof body.name === "string" ? body.name.trim() : "";

    const description =
      typeof body.description === "string"
        ? body.description.trim()
        : null;

    if (!name) {
      return NextResponse.json(
        {
          success: false,
          message: "Role name is required.",
        },
        { status: 400 }
      );
    }

    if (name.length < 2 || name.length > 50) {
      return NextResponse.json(
        {
          success: false,
          message: "Role name must be between 2 and 50 characters.",
        },
        { status: 400 }
      );
    }

    if (description && description.length > 500) {
      return NextResponse.json(
        {
          success: false,
          message: "Description must not exceed 500 characters.",
        },
        { status: 400 }
      );
    }

    const existingRole = await prisma.role.findFirst({
      where: {
        name: {
          equals: name,
          mode: "insensitive",
        },
      },
      select: {
        id: true,
      },
    });

    if (existingRole) {
      return NextResponse.json(
        {
          success: false,
          message: "A role with this name already exists.",
        },
        { status: 409 }
      );
    }

    const grants = await resolvePermissionKeys(body.permissions === undefined ? [] : body.permissions);
    if (!grants) {
      return NextResponse.json({ success: false, message: "Invalid role permissions." }, { status: 400 });
    }

    const role = await prisma.$transaction(async (tx) => {
      const created = await tx.role.create({
      data: {
        name,
        description: description || null,
        isSystem: false,
        status: "ACTIVE",
        permissions: { create: grants.map(({ id }) => ({ permissionId: id })) },
      },
      select: {
        id: true,
        name: true,
        description: true,
        isSystem: true,
        status: true,
        createdAt: true,
        updatedAt: true,
      },
    });

      await createActivityLog({
        userId: auth.user.id, action: "CREATE", module: "roles", referenceType: "Role",
        referenceId: created.id, description: "Role created.",
        newData: { permissions: grants.map(({ key }) => key) },
      }, tx);
      return created;
    });

    return NextResponse.json(
      {
        success: true,
        message: "Role created successfully.",
        data: role,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("CREATE ROLE ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to create role.",
      },
      { status: 500 }
    );
  }
}