
import {
  createRecord,
  deactivateRecord,
  getRecord,
  listRecords,
  updateRecord,
} from "@/modules/module-kit";

import { roleInclude } from "./role.mapper";

import type {
  RoleListQuery,
} from "./role.types";

const MODEL = "role";

export const roleRepository = {
  list: (query: RoleListQuery = {}) =>
    listRecords(MODEL, query, {
      include: roleInclude,
      searchFields: ["name"],
    }),

  get: (id: string) =>
    getRecord(MODEL, id, roleInclude),

  create: (data: Record<string, unknown>) =>
    createRecord(MODEL, data, roleInclude),

  update: (
    id: string,
    data: Record<string, unknown>
  ) =>
    updateRecord(MODEL, id, data, roleInclude),

  deactivate: (id: string) =>
    deactivateRecord(MODEL, id),
};
