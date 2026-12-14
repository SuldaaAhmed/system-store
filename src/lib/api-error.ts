import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";

export function apiError(error: unknown, fallback = "An unexpected error occurred.") {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") {
      return NextResponse.json({ success: false, message: "A record with this value already exists." }, { status: 409 });
    }
    if (error.code === "P2025") {
      return NextResponse.json({ success: false, message: "The requested record was not found." }, { status: 404 });
    }
    if (error.code === "P2034") {
      return NextResponse.json({ success: false, message: "A concurrent update occurred. Please retry." }, { status: 409 });
    }
  }
  console.error(fallback, error);
  return NextResponse.json({ success: false, message: fallback }, { status: 500 });
}