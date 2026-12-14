import { verificationRepository } from "./verification.repository";
import { validateCreate, validateUpdate } from "./verification.validation";
import { prisma } from "@/lib/prisma";

export const verificationService = {
  list: (query: any = {}) => verificationRepository.list(query),
  get: (id: string) => verificationRepository.get(id),

  create: async (input: unknown, actorId?: string) => { const data = validateCreate(input) as any; return { data, actorId, instruction: "Use the dedicated transactional workflow below; generic create is intentionally blocked." }; },
  update: async (_id: string, _input: unknown) => { throw new Error("Use the dedicated state-transition command; direct status updates are blocked."); },
  remove: async (_id: string) => { throw new Error("Workflow records are retained; cancel/approve through dedicated commands."); },
  /** A generic service must never bypass approval or stock-ledger transactions. */
  requireDedicatedCommand: () => { throw new Error("Call the module's explicit approve/complete/cancel command."); },
};
