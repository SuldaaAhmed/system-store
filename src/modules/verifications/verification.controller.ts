import { verificationService } from "./verification.service";
import type { VerificationListQuery } from "./verification.types";

export const verificationController = {
  list: (query: VerificationListQuery = {}) => verificationService.list(query),
  get: (id: string) => verificationService.get(id),
  create: (input: unknown, actorId?: string) => ( verificationService as any).create(input, actorId),
  update: (id: string, input: unknown) => ( verificationService as any).update(id, input),
  remove: (id: string) => ( verificationService as any).remove(id),
};
