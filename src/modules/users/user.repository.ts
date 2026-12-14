
import {
  createRecord,
  deactivateRecord,
  getRecord,
  listRecords,
  updateRecord,
} from "@/modules/module-kit";

import {
  mapUser,
  mapUserPage,
  userInclude,
} from "./user.mapper";

import type { UserListQuery } from "./user.types";

const MODEL = "user";

export const userRepository = {
  list: async (query: UserListQuery = {}) => {
    const result = await listRecords(MODEL, query, {
      include: userInclude,
      searchFields: ["name", "username", "email"],
    });

    return mapUserPage(result);
  },

  get: async (id: string) => {
    const result = await getRecord(MODEL, id, userInclude);
    return mapUser(result);
  },

  create: async (data: Record<string, unknown>) => {
    const result = await createRecord(MODEL, data, userInclude);
    return mapUser(result);
  },

  update: async (
    id: string,
    data: Record<string, unknown>
  ) => {
    const result = await updateRecord(
      MODEL,
      id,
      data,
      userInclude
    );

    return mapUser(result);
  },

  deactivate: (id: string) =>
    deactivateRecord(MODEL, id),
};
