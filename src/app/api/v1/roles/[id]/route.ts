import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { resolvePermissionKeys } from "@/lib/role-permission";
import { createActivityLog } from "@/services/activity-log.service";
import { requirePermission } from "@/lib/permission-guard";
import { Prisma } from "@prisma/client";

// ==========================================
// ROUTE PARAMS
// ==========================================

type RouteContext = {
  params: Promise<{ id: string }>;
};

// ==========================================
// GET SINGLE ROLE
// ==========================================

export async function GET(
  request: NextRequest,
  { params }: RouteContext
) {
  try {
    const auth = await requirePermission(request, "roles.read");

    if (auth.response) return auth.response;

    const { id } = await params;

    if (!id?.trim()) {
      return NextResponse.json(
        { success: false, message: "Role ID is required." },
        { status: 400 }
      );
    }

    const role = await prisma.role.findUnique({
      where: { id },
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
        users: {
          select: {
            id: true,
            name: true,
            username: true,
            email: true,
            status: true,
          },
          take: 20,
          orderBy: {
            createdAt: "desc",
          },
        },
      },
    });

    if (!role) {
      return NextResponse.json(
        { success: false, message: "Role not found." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Role retrieved successfully.",
      data: {
        id: role.id,
        name: role.name,
        description: role.description,
        isSystem: role.isSystem,
        status: role.status,
        usersCount: role._count.users,
        permissionsCount: role._count.permissions,
        permissions: role.permissions.map(
          (item) => item.permission
        ),
        users: role.users,
        createdAt: role.createdAt,
        updatedAt: role.updatedAt,
      },
    });
  } catch (error) {
    console.error("GET SINGLE ROLE ERROR:", error);

    return NextResponse.json(
      { success: false, message: "Failed to retrieve role." },
      { status: 500 }
    );
  }
}

// ==========================================
// UPDATE ROLE
// ==========================================

export async function PATCH(
  request: NextRequest,
  { params }: RouteContext
) {
  try {
    const auth = await requirePermission(request, "roles.update", { superAdminOnly: true });

    if (auth.response) return auth.response;

    const { id } = await params;

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ success: false, message: "Invalid role data." }, { status: 400 });
    }

    const existingRole = await prisma.role.findUnique({
      where: { id },
    });

    if (!existingRole) {
      return NextResponse.json(
        { success: false, message: "Role not found." },
        { status: 404 }
      );
    }

    // System roles cannot be modified here.
    if (existingRole.isSystem) {
      return NextResponse.json(
        {
          success: false,
          message: "System roles cannot be modified.",
        },
        { status: 403 }
      );
    }

    const data: Prisma.RoleUpdateInput = {};

    if (body.name !== undefined) {
      if (typeof body.name !== "string") {
        return NextResponse.json(
          { success: false, message: "Role name must be text." },
          { status: 400 }
        );
      }

      const name = body.name.trim();

      if (name.length < 2 || name.length > 50) {
        return NextResponse.json(
          {
            success: false,
            message: "Role name must be between 2 and 50 characters.",
          },
          { status: 400 }
        );
      }

      const duplicateRole = await prisma.role.findFirst({
        where: {
          id: { not: id },
          name: {
            equals: name,
            mode: "insensitive",
          },
        },
        select: { id: true },
      });

      if (duplicateRole) {
        return NextResponse.json(
          {
            success: false,
            message: "A role with this name already exists.",
          },
          { status: 409 }
        );
      }

      data.name = name;
    }

    if (body.description !== undefined) {
      if (
        body.description !== null &&
        typeof body.description !== "string"
      ) {
        return NextResponse.json(
          {
            success: false,
            message: "Description must be text or null.",
          },
          { status: 400 }
        );
      }

      const description =
        typeof body.description === "string"
          ? body.description.trim()
          : null;

      if (description && description.length > 500) {
        return NextResponse.json(
          {
            success: false,
            message: "Description must not exceed 500 characters.",
          },
          { status: 400 }
        );
      }

      data.description = description || null;
    }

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

    const grants = body.permissions === undefined ? undefined : await resolvePermissionKeys(body.permissions);
    if (grants === null) {
      return NextResponse.json({ success: false, message: "Invalid role permissions." }, { status: 400 });
    }

    if (Object.keys(data).length === 0 && grants === undefined) {
      return NextResponse.json(
        {
          success: false,
          message: "No valid fields provided for update.",
        },
        { status: 400 }
      );
    }

    const updatedRole = await prisma.$transaction(async (tx) => {
      const updated = await tx.role.update({
      where: { id },
      data: {
        ...data,
        ...(grants ? { permissions: {
          deleteMany: {},
          create: grants.map(({ id }) => ({ permissionId: id })),
        } } : {}),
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
        userId: auth.user.id, action: "UPDATE", module: "roles", referenceType: "Role",
        referenceId: id, description: grants ? "Role updated and permissions changed." : "Role updated.",
        newData: grants ? { permissions: grants.map(({ key }) => key) } : undefined,
      }, tx);
      return updated;
    });

    return NextResponse.json({
      success: true,
      message: "Role updated successfully.",
      data: updatedRole,
    });
  } catch (error) {
    console.error("UPDATE ROLE ERROR:", error);

    return NextResponse.json(
      { success: false, message: "Failed to update role." },
      { status: 500 }
    );
  }
}

// ==========================================
// DELETE ROLE
// ==========================================

export async function DELETE(
  request: NextRequest,
  { params }: RouteContext
) {
  try {
    const auth = await requirePermission(request, "roles.delete", { superAdminOnly: true });

    if (auth.response) return auth.response;

    const { id } = await params;

    const role = await prisma.role.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            users: true,
          },
        },
      },
    });

    if (!role) {
      return NextResponse.json(
        { success: false, message: "Role not found." },
        { status: 404 }
      );
    }

    if (role.isSystem) {
      return NextResponse.json(
        {
          success: false,
          message: "System roles cannot be deleted.",
        },
        { status: 403 }
      );
    }

    if (role._count.users > 0) {
      return NextResponse.json(
        {
          success: false,
          message:
            "This role has assigned users. Reassign those users before deleting the role.",
        },
        { status: 409 }
      );
    }

    await prisma.role.delete({
      where: { id },
    });

    return NextResponse.json({
      success: true,
      message: "Role deleted successfully.",
    });
  } catch (error) {
    console.error("DELETE ROLE ERROR:", error);

    return NextResponse.json(
      { success: false, message: "Failed to delete role." },
      { status: 500 }
    );
  }
}