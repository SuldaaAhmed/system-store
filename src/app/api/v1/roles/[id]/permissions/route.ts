import { NextRequest, NextResponse } from "next/server";
import { createActivityLog } from "@/services/activity-log.service";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permission-guard";

// ==========================================
// ROUTE PARAMS
// ==========================================

type RouteContext = {
  params: Promise<{ id: string }>;
};

// ==========================================
// GET ROLE PERMISSIONS
// ==========================================

export async function GET(
  request: NextRequest,
  { params }: RouteContext
) {
  try {
    const auth = await requirePermission(request, "roles.read");

    if (auth.response) return auth.response;

    const { id } = await params;

    const role = await prisma.role.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        isSystem: true,
        status: true,
      },
    });

    if (!role) {
      return NextResponse.json(
        {
          success: false,
          message: "Role not found.",
        },
        { status: 404 }
      );
    }

    const [allPermissions, assignedPermissions] =
      await Promise.all([
        prisma.permission.findMany({
          orderBy: [
            { module: "asc" },
            { action: "asc" },
          ],
          select: {
            id: true,
            key: true,
            module: true,
            action: true,
            description: true,
          },
        }),

        prisma.rolePermission.findMany({
          where: { roleId: id },
          select: {
            permissionId: true,
          },
        }),
      ]);

    const assignedIds = new Set(
      assignedPermissions.map((item) => item.permissionId)
    );

    return NextResponse.json({
      success: true,
      message: "Role permissions retrieved successfully.",
      data: {
        role,
        totalPermissions: allPermissions.length,
        assignedPermissions: assignedIds.size,
        permissions: allPermissions.map((permission) => ({
          ...permission,
          assigned: assignedIds.has(permission.id),
        })),
      },
    });
  } catch (error) {
    console.error("GET ROLE PERMISSIONS ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to retrieve role permissions.",
      },
      { status: 500 }
    );
  }
}

// ==========================================
// ASSIGN / REPLACE ROLE PERMISSIONS
// ==========================================

export async function PUT(
  request: NextRequest,
  { params }: RouteContext
) {
  try {
    const auth = await requirePermission(
      request,
      "roles.assign_permissions", { superAdminOnly: true }
    );

    if (auth.response) return auth.response;

    const { id } = await params;

    const body = await request.json().catch(() => null);

    // Validate permissionIds
    if (!Array.isArray(body?.permissionIds)) {
      return NextResponse.json(
        {
          success: false,
          message: "permissionIds must be an array.",
        },
        { status: 400 }
      );
    }

    const permissionIds: unknown[] = body.permissionIds;

    if (
      permissionIds.length > 500 ||
      !permissionIds.every(
        (permissionId) =>
          typeof permissionId === "string" &&
          permissionId.trim().length > 0
      )
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid permission IDs.",
        },
        { status: 400 }
      );
    }

    const uniquePermissionIds = [
      ...new Set(permissionIds as string[]),
    ];

    if (uniquePermissionIds.length !== permissionIds.length) {
      return NextResponse.json(
        {
          success: false,
          message: "Duplicate permission IDs are not allowed.",
        },
        { status: 400 }
      );
    }

    // Check role
    const role = await prisma.role.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        isSystem: true,
      },
    });

    if (!role) {
      return NextResponse.json(
        {
          success: false,
          message: "Role not found.",
        },
        { status: 404 }
      );
    }

    // Protect system roles
    if (role.isSystem) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Permissions of system roles cannot be modified through this API.",
        },
        { status: 403 }
      );
    }

    // Verify all permissions exist
    const existingPermissions =
      await prisma.permission.findMany({
        where: {
          id: {
            in: uniquePermissionIds,
          },
        },
        select: {
          id: true,
          key: true,
        },
      });

    if (
      existingPermissions.length !== uniquePermissionIds.length
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "One or more permission IDs do not exist.",
        },
        { status: 400 }
      );
    }

    // Replace existing permissions atomically
    await prisma.$transaction(async (tx) => {
      await tx.rolePermission.deleteMany({
        where: { roleId: id },
      });

      if (uniquePermissionIds.length > 0) {
        await tx.rolePermission.createMany({
          data: uniquePermissionIds.map((permissionId) => ({
            roleId: id,
            permissionId,
          })),
          skipDuplicates: true,
        });
      }
      await createActivityLog({
        userId: auth.user.id, action: "UPDATE", module: "roles", referenceType: "Role",
        referenceId: id, description: "Role permissions changed.",
        newData: { permissions: existingPermissions.map(({ key }) => key) },
      }, tx);
    });

    // Return updated permissions
    const updatedPermissions =
      await prisma.rolePermission.findMany({
        where: { roleId: id },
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
      });

    return NextResponse.json({
      success: true,
      message: "Role permissions updated successfully.",
      data: {
        roleId: id,
        roleName: role.name,
        totalAssigned: updatedPermissions.length,
        permissions: updatedPermissions.map(
          (item) => item.permission
        ),
      },
    });
  } catch (error) {
    console.error("UPDATE ROLE PERMISSIONS ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to update role permissions.",
      },
      { status: 500 }
    );
  }
}