
import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { ZodError } from "zod";

// ==========================================
// API ERROR HANDLER
// ==========================================

export function handleApiError(
  error: unknown,
  context = "API"
): NextResponse {
  console.error(`[${context}]`, error);

  // ----------------------------------------
  // ZOD VALIDATION ERROR
  // ----------------------------------------

  if (error instanceof ZodError) {
    return NextResponse.json(
      {
        success: false,
        message: "Validation failed.",
        errors: error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
        })),
      },
      { status: 400 }
    );
  }

  // ----------------------------------------
  // PRISMA KNOWN REQUEST ERROR
  // ----------------------------------------

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    switch (error.code) {
      case "P2002":
        return NextResponse.json(
          {
            success: false,
            message: "A record with this information already exists.",
            field: error.meta?.target ?? null,
          },
          { status: 409 }
        );

      case "P2003":
        return NextResponse.json(
          {
            success: false,
            message:
              "This operation cannot be completed because related records exist.",
          },
          { status: 409 }
        );

      case "P2025":
        return NextResponse.json(
          {
            success: false,
            message: "Requested record was not found.",
          },
          { status: 404 }
        );

      case "P2014":
        return NextResponse.json(
          {
            success: false,
            message:
              "This operation would violate a required relationship.",
          },
          { status: 409 }
        );

      default:
        return NextResponse.json(
          {
            success: false,
            message: "Database operation failed.",
            ...(process.env.NODE_ENV === "development"
              ? { code: error.code }
              : {}),
          },
          { status: 500 }
        );
    }
  }

  // ----------------------------------------
  // PRISMA VALIDATION ERROR
  // ----------------------------------------

  if (error instanceof Prisma.PrismaClientValidationError) {
    return NextResponse.json(
      {
        success: false,
        message: "Invalid database operation.",
        ...(process.env.NODE_ENV === "development"
          ? { details: error.message }
          : {}),
      },
      { status: 400 }
    );
  }

  // ----------------------------------------
  // GENERAL ERROR
  // ----------------------------------------

  const message =
    error instanceof Error
      ? error.message
      : "An unexpected error occurred.";

  return NextResponse.json(
    {
      success: false,
      message:
        process.env.NODE_ENV === "development"
          ? message
          : "Internal server error.",
    },
    { status: 500 }
  );
}

// ==========================================
// ASYNC API WRAPPER
// ==========================================

export function withErrorHandler<T extends unknown[]>(
  handler: (...args: T) => Promise<Response>,
  context = "API"
) {
  return async (...args: T): Promise<Response> => {
    try {
      return await handler(...args);
    } catch (error) {
      return handleApiError(error, context);
    }
  };
}
