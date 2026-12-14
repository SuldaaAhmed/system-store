import { permissionRepository } from "./permission.repository";
import { validateCreate, validateUpdate } from "./permission.validation";
import { prisma } from "@/lib/prisma";

export const permissionService = {
  list: (query: any = {}) => permissionRepository.list(query),
  get: (id: string) => permissionRepository.get(id),

  create: async (_input: unknown) => { throw new Error("This module is read-only. Use its dedicated command/service."); },
  update: async (_id: string, _input: unknown) => { throw new Error("This module is read-only."); },
  remove: async (_id: string) => { throw new Error("This record is immutable."); },
};
