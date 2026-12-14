import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    // Test PostgreSQL database connection
    await prisma.$queryRaw`SELECT 1`;

    return Response.json(
      {
        success: true,
        message: "Backend and Database are connected successfully.",
        database: "connected",
        timestamp: new Date().toISOString(),
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Health Check Error:", error);

    return Response.json(
      {
        success: false,
        message: "Database connection failed.",
        database: "disconnected",
        timestamp: new Date().toISOString(),
      },
      { status: 500 }
    );
  }
}