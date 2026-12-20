import { config } from "dotenv";
import { Prisma } from "@prisma/client";
import { hashPassword, isStrongPassword } from "../src/lib/password";

const localConfig: Record<string, string> = {};
config({ path: ".env.local", quiet: true, processEnv: localConfig });
if (!process.env.DATABASE_URL && localConfig.DATABASE_URL) {
  process.env.DATABASE_URL = localConfig.DATABASE_URL;
}

class SetupError extends Error {}

async function main() {
  const mode = process.argv[2] ?? "create";
  if (!["create", "reset", "status"].includes(mode) || process.argv.length > 3) {
    throw new SetupError("Usage: tsx prisma/create-super-admin.ts [create|reset|status]");
  }

  if (!process.env.DATABASE_URL) {
    throw new SetupError("Set DATABASE_URL or run from system-store with .env.local configured.");
  }

  const { prisma } = await import("../src/lib/prisma");
  const { createActivityLog } = await import("../src/services/activity-log.service");

  try {
    const username = process.env.SUPER_ADMIN_USERNAME?.trim();
    const email = process.env.SUPER_ADMIN_EMAIL?.trim().toLowerCase();
    const name = process.env.SUPER_ADMIN_NAME?.trim();
    let passwordHash: string | undefined;

    if (mode !== "status") {
      if (mode === "create" && (!username || !/^[A-Za-z0-9_.-]{1,50}$/.test(username))) {
        throw new SetupError("Choose a username of up to 50 letters, digits, dots, underscores or hyphens.");
      }
      if (mode === "reset" && !username && !email) {
        throw new SetupError("Set SUPER_ADMIN_USERNAME or SUPER_ADMIN_EMAIL to identify the existing account.");
      }
      if (email && (email.length > 255 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
        throw new SetupError("Enter a valid email address or leave SUPER_ADMIN_EMAIL unset.");
      }
      if (name && name.length > 100) throw new SetupError("Name must be at most 100 characters.");

      const password = process.env.SUPER_ADMIN_PASSWORD;
      if (!password || !isStrongPassword(password)) {
        throw new SetupError("Use a password with at least 8 characters, a letter and a number, and at most 72 UTF-8 bytes.");
      }
      passwordHash = await hashPassword(password);
    }

    for (let attempt = 0; ; attempt++) {
      try {
        const accounts = await prisma.$transaction(async (tx) => {
          const role = await tx.role.findUnique({ where: { name: "Super Admin" } });
          if (!role?.isSystem || role.status !== "ACTIVE") {
            throw new SetupError("The active built-in Super Admin role is required. Check the configured database and Prisma seed.");
          }

          const select = { id: true, username: true, email: true, status: true } as const;
          const existing = await tx.user.findMany({ where: { roleId: role.id }, select });
          if (mode === "status") return existing;

          if (mode === "create") {
            if (existing.length) {
              throw new SetupError("A Super Admin already exists. Run status to identify the account, then use reset.");
            }
            const created = await tx.user.create({
              data: { username, email, name: name || username, passwordHash, roleId: role.id, status: "ACTIVE" },
              select,
            });
            await createActivityLog({
              action: "CREATE", module: "users", referenceType: "User", referenceId: created.id,
              description: "Initial Super Admin created by local setup.",
            }, tx);
            return [created];
          }

          const matches = existing.filter((user) =>
            (!username || user.username === username) && (!email || user.email === email)
          );
          if (matches.length !== 1) {
            throw new SetupError("No unique Super Admin matches the supplied login identifier. Run status to check it.");
          }

          const account = await tx.user.update({
            where: { id: matches[0].id, roleId: role.id },
            data: { passwordHash, status: "ACTIVE" },
            select,
          });
          await tx.session.deleteMany({ where: { userId: account.id } });
          await createActivityLog({
            action: "UPDATE", module: "users", referenceType: "User", referenceId: account.id,
            description: "Super Admin password reset by local setup and sessions revoked.",
          }, tx);
          return [account];
        }, {
  isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
  maxWait: 15000,
  timeout: 30000,
});

        if (!accounts.length) console.log("No Super Admin account exists.");
        for (const account of accounts) {
          const identifier = account.username ?? account.email ?? "(no username or email)";
          const result = mode === "create" ? "Created" : mode === "reset" ? "Reset" : "Found";
          console.log(`${result} Super Admin. Login: ${JSON.stringify(identifier)}. Status: ${account.status}.`);
        }
        return;
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034" && attempt < 2) continue;
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
          throw new SetupError("The username or email is already in use. Run status to check for an existing Super Admin.");
        }
        throw error;
      }
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof SetupError ? error.message : "Super Admin setup failed. Check the database connection and migrations.");
  process.exitCode = 1;
});
