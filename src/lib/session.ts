import { createHash, randomBytes } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

const SESSION_DURATION_DAYS = 7;

// Hash the session token before storing it in the database.
function hashSessionToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

// Create a new user session.
export async function createSession(userId: string, db: Prisma.TransactionClient = prisma) {
  const token = randomBytes(32).toString("hex");
  const hashedToken = hashSessionToken(token);

  const expires = new Date(
    Date.now() + SESSION_DURATION_DAYS * 24 * 60 * 60 * 1000
  );

  await db.session.create({
    data: {
      sessionToken: hashedToken,
      userId,
      expires,
    },
  });

  return {
    token,
    expires,
  };
}

// Find a session using its original token.
export async function getSession(token: string) {
  if (!token) return null;

  const hashedToken = hashSessionToken(token);

  const session = await prisma.session.findUnique({
    where: {
      sessionToken: hashedToken,
    },
    select: {
      sessionToken: true,
      userId: true,
      expires: true,
      user: {
        select: {
          id: true,
          name: true,
          username: true,
          email: true,
          status: true,
          roleId: true,
          role: { select: { name: true, isSystem: true, status: true } },
        },
      },
    },
  });

  if (!session) return null;

  if (session.expires <= new Date() || session.user.status !== "ACTIVE" || session.user.role?.status === "INACTIVE") {
    await prisma.session.deleteMany({
      where: {
        sessionToken: hashedToken,
      },
    });

    return null;
  }

  return session;
}

// Delete a session during logout.
export async function deleteSession(token: string, db: Prisma.TransactionClient = prisma) {
  if (!token) return;

  const hashedToken = hashSessionToken(token);

  return db.session.deleteMany({
    where: {
      sessionToken: hashedToken,
    },
  });
}