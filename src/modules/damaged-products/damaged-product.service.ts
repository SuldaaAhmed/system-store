import type { Prisma } from "@prisma/client";
import { damagedproductRepository } from "./damaged-product.repository";
import { validateCreate, validateUpdate } from "./damaged-product.validation";

export const damagedproductService = {
  list: (query: any = {}) => damagedproductRepository.list(query),
  get: (id: string) => damagedproductRepository.get(id),

  create: async (input: unknown, actorId?: string) => { const data = validateCreate(input) as any; return { data, actorId, instruction: "Use the dedicated transactional workflow below; generic create is intentionally blocked." }; },
  update: async (_id: string, _input: unknown) => { throw new Error("Use the dedicated state-transition command; direct status updates are blocked."); },
  remove: async (_id: string) => { throw new Error("Workflow records are retained; cancel/approve through dedicated commands."); },
  /** A generic service must never bypass approval or stock-ledger transactions. */
  requireDedicatedCommand: () => { throw new Error("Call the module's explicit approve/complete/cancel command."); },
};
export function createDamageRecord(data: Prisma.DamagedProductUncheckedCreateInput, tx: Prisma.TransactionClient) {
  return tx.damagedProduct.create({
    data,
    include: {
      product: { select: { id: true, name: true, unit: true } },
      recordedBy: { select: { id: true, name: true, username: true } },
      warehouse: { select: { id: true, name: true } },
    },
  });
}
