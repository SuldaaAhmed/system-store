
import { activitylogRepository } from "./activity-log.repository";
import { validateCreate, validateUpdate } from "./activity-log.validation";
import { prisma } from "@/lib/prisma";

export const activitylogService = {
  list: (query: any = {}) => activitylogRepository.list(query),
  get: (id: string) => activitylogRepository.get(id),

  create: async (_input: unknown) => { throw new Error("This module is read-only. Use its dedicated command/service."); },
  update: async (_id: string, _input: unknown) => { throw new Error("This module is read-only."); },
  remove: async (_id: string) => { throw new Error("This record is immutable."); },
};