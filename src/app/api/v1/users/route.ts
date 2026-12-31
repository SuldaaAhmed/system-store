import { NextRequest, NextResponse } from "next/server";
import { createActivityLog } from "@/services/activity-log.service";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permission-guard";
import { hashPassword, isStrongPassword } from "@/lib/password";

// ==========================================
// GET ALL USERS
// ==========================================

export async function GET(request: NextRequest) {
  try {
    // Permission check
    const auth = await requirePermission(request, "users.read");

    if (auth.response) {
      return auth.response;
    }

    // Pagination
    const { searchParams } = new URL(request.url);

    const page = Math.max(
      1,
      Math.min(1_000_000, Math.trunc(Number(searchParams.get("page"))) || 1)
    );

    const limit = Math.min(
      100,
      Math.max(1, Math.trunc(Number(searchParams.get("limit"))) || 10)
    );

    const search = searchParams.get("search")?.trim() || "";
    const status = searchParams.get("status")?.toUpperCase();
    const roleId = searchParams.get("roleId");

    if (status && !["ACTIVE", "INACTIVE"].includes(status)) {
      return NextResponse.json(
        { success: false, message: "Invalid user status." },
        { status: 400 }
      );
    }

    const where = {
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: "insensitive" as const } },
              { username: { contains: search, mode: "insensitive" as const } },
              { email: { contains: search, mode: "insensitive" as const } },
            ],
          }
        : {}),
      ...(status ? { status: status as "ACTIVE" | "INACTIVE" } : {}),
      ...(roleId ? { roleId } : {}),
    };

    const [users, total] = await prisma.$transaction([
      prisma.user.findMany({
        where,
        select: {
          id: true,
          name: true,
          username: true,
          email: true,
          status: true,
          roleId: true,
          role: {
            select: {
              id: true,
              name: true,
            },
          },
          createdAt: true,
          updatedAt: true,
          activityLogs: {
            where: { action: "LOGIN" }, orderBy: { createdAt: "desc" }, take: 1,
            select: { createdAt: true },
          },
        },
        orderBy: {
          createdAt: "desc",
        },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.user.count({ where }),
    ]);

    return NextResponse.json(
      {
        success: true,
        message: "Users retrieved successfully.",
        data: users.map(({ activityLogs, ...user }) => ({ ...user, lastLoginAt: activityLogs[0]?.createdAt ?? null })),
        pagination: {
          total,
          page,
          limit,
          totalPages: Math.ceil(total / limit),
        },
      },
      {
        status: 200,
        headers: { "Cache-Control": "no-store" },
      }
    );
  } catch (error) {
    console.error("GET USERS ERROR:", error);

    return NextResponse.json(
      { success: false, message: "Unable to retrieve users." },
      { status: 500 }
    );
  }
}

// ==========================================
// CREATE USER
// ==========================================

export async function POST(request: NextRequest) {
  try {
    // Permission check
    const auth = await requirePermission(request, "users.create", { superAdminOnly: true });

    if (auth.response) {
      return auth.response;
    }

    // Read request body
    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { success: false, message: "Invalid JSON request body." },
        { status: 400 }
      );
    }

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json(
        { success: false, message: "Invalid request data." },
        { status: 400 }
      );
    }

    const data = body as Record<string, unknown>;

    const name =
      typeof data.name === "string" ? data.name.trim() : "";

    const username =
      typeof data.username === "string"
        ? data.username.trim()
        : "";

    const email =
      typeof data.email === "string"
        ? data.email.trim().toLowerCase()
        : "";

    const password =
      typeof data.password === "string" ? data.password : "";

    const roleId =
      typeof data.roleId === "string" ? data.roleId.trim() : "";

    // ==========================================
    // VALIDATION
    // ==========================================

    if (!name || !username || !password || !roleId) {
      return NextResponse.json(
        {
          success: false,
          message: "Name, username, password and role are required.",
        },
        { status: 400 }
      );
    }

    if (name.length > 100 || username.length > 50) {
      return NextResponse.json(
        { success: false, message: "Name or username is too long." },
        { status: 400 }
      );
    }

    if (!/^[a-zA-Z0-9_.-]+$/.test(username)) {
      return NextResponse.json(
        {
          success: false,
          message: "Username can only contain letters, numbers, dots, underscores and hyphens.",
        },
        { status: 400 }
      );
    }

    if (data.email != null && typeof data.email !== "string") {
      return NextResponse.json({ success: false, message: "Invalid email address." }, { status: 400 });
    }

    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { success: false, message: "Invalid email address." },
        { status: 400 }
      );
    }

    if (email.length > 255) {
      return NextResponse.json(
        { success: false, message: "Email address is too long." },
        { status: 400 }
      );
    }

    if (!isStrongPassword(password)) {
      return NextResponse.json(
        {
          success: false,
          message: "Use at least 8 characters with a letter and a number, up to 72 bytes.",
        },
        { status: 400 }
      );
    }

    if (new TextEncoder().encode(password).length > 72) {
      return NextResponse.json(
        {
          success: false,
          message: "Password must not exceed 72 bytes.",
        },
        { status: 400 }
      );
    }

    // ==========================================
    // CHECK ROLE
    // ==========================================

    const role = await prisma.role.findUnique({
      where: { id: roleId },
      select: {
        id: true,
        name: true,
        isSystem: true,
        status: true,
      },
    });

    if (!role || role.status !== "ACTIVE") {
      return NextResponse.json(
        { success: false, message: "Selected role does not exist or is inactive." },
        { status: 400 }
      );
    }

    // ==========================================
    // CHECK DUPLICATES
    // ==========================================

    if (role.name !== "Invoice Officer" && (!role.isSystem || !["Admin", "Manager", "Storekeeper"].includes(role.name))) {
      return NextResponse.json(
        { success: false, message: "Choose Admin, Manager, Storekeeper or Invoice Officer." },
        { status: 403 }
      );
    }

    const duplicate = await prisma.user.findFirst({
      where: {
        OR: [
          { username },
          ...(email ? [{ email }] : []),
        ],
      },
      select: {
        username: true,
        email: true,
      },
    });

    if (duplicate) {
      return NextResponse.json(
        {
          success: false,
          message: "Username or email is already registered.",
        },
        { status: 409 }
      );
    }

    // ==========================================
    // HASH PASSWORD
    // ==========================================

    const passwordHash = await hashPassword(password);

    // ==========================================
    // CREATE USER
    // ==========================================

    const user = await prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
      data: {
        name,
        username,
        email: email || null,
        passwordHash,
        roleId: role.id,
        status: "ACTIVE",
      },
      select: {
        id: true,
        name: true,
        username: true,
        email: true,
        status: true,
        roleId: true,
        role: {
          select: {
            id: true,
            name: true,
          },
        },
        createdAt: true,
      },
    });

      await createActivityLog({
        userId: auth.user.id, action: "CREATE", module: "users", referenceType: "User",
        referenceId: created.id, description: "User account created.",
        newData: { roleId: created.roleId, status: created.status },
      }, tx);
      return created;
    });

    return NextResponse.json(
      {
        success: true,
        message: "User created successfully.",
        data: user,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("CREATE USER ERROR:", error);

    // Handle unique constraint errors
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2002"
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Username or email is already registered.",
        },
        { status: 409 }
      );
    }

    return NextResponse.json(
      { success: false, message: "Unable to create user." },
      { status: 500 }
    );
  }
}
