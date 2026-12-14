
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

// ==========================================
// VALIDATION RESULT
// ==========================================

export type ValidationResult<T> =
  | {
      success: true;
      data: T;
      response: null;
    }
  | {
      success: false;
      data: null;
      response: NextResponse;
    };

// ==========================================
// FORMAT VALIDATION ERRORS
// ==========================================

function createValidationResponse(error: z.ZodError) {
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

// ==========================================
// VALIDATE REQUEST BODY
// ==========================================

export async function validateBody<T>(
  request: NextRequest,
  schema: z.ZodType<T>
): Promise<ValidationResult<T>> {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return {
      success: false,
      data: null,
      response: NextResponse.json(
        {
          success: false,
          message: "Invalid JSON request body.",
        },
        { status: 400 }
      ),
    };
  }

  const result = schema.safeParse(body);

  if (!result.success) {
    return {
      success: false,
      data: null,
      response: createValidationResponse(result.error),
    };
  }

  return {
    success: true,
    data: result.data,
    response: null,
  };
}

// ==========================================
// VALIDATE QUERY PARAMETERS
// ==========================================

export function validateQuery<T>(
  request: NextRequest,
  schema: z.ZodType<T>
): ValidationResult<T> {
  const query = Object.fromEntries(
    request.nextUrl.searchParams.entries()
  );

  const result = schema.safeParse(query);

  if (!result.success) {
    return {
      success: false,
      data: null,
      response: createValidationResponse(result.error),
    };
  }

  return {
    success: true,
    data: result.data,
    response: null,
  };
}

// ==========================================
// VALIDATE BODY OR QUERY
// ==========================================

export async function validateRequest<T>(
  request: NextRequest,
  schema: z.ZodType<T>,
  source: "body" | "query" = "body"
): Promise<ValidationResult<T>> {
  if (source === "query") {
    return validateQuery(request, schema);
  }

  return validateBody(request, schema);
}
