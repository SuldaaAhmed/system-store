import { authRepository } from "./auth.repository";
import { validateCreate, validateUpdate } from "./auth.validation";
import { prisma } from "@/lib/prisma";

export const authService = {
  list: (query: any = {}) => authRepository.list(query),
  get: (id: string) => authRepository.get(id),

  login: async (identity: string, password: string) => {
    const bcrypt = await import("bcryptjs");
    const user = await prisma.user.findFirst({ where: { OR: [{ username: identity }, { email: identity }] }, include: { role: { include: { permissions: { include: { permission: true } } } } } });
    if (!user || user.status !== "ACTIVE" || !user.passwordHash || !(await bcrypt.compare(password, user.passwordHash))) throw new Error("Invalid username/email or password.");
    const { createSession } = await import("@/lib/session");
    const session = await createSession(user.id);
    const { passwordHash, ...safeUser } = user;
    return { user: safeUser, token: session.token, expires: session.expires };
  },
  logout: async (token: string) => { const { deleteSession } = await import("@/lib/session"); await deleteSession(token); return { success: true }; },
  create: async () => { throw new Error("Create users through users module, never through auth."); },
  update: async () => { throw new Error("Use change-password or users module."); },
  remove: async () => { throw new Error("Authentication accounts cannot be deleted here."); },
};