
import {
  createRecord,
  deactivateRecord,
  getRecord,
  listRecords,
  updateRecord,
} from "@/modules/module-kit";

import { settingInclude } from "./setting.mapper";

import type { SettingListQuery } from "./setting.types";

const MODEL = "storeSettings";

export const settingRepository = {
  list(query: SettingListQuery) {
    return listRecords(MODEL, query, {
      include: settingInclude,
      searchFields: ["storeName"],
      orderBy: { createdAt: "desc" },
    });
  },

  get(id: string) {
    return getRecord(MODEL, id, settingInclude);
  },

  create(data: Record<string, unknown>) {
    return createRecord(MODEL, data, settingInclude);
  },

  update(id: string, data: Record<string, unknown>) {
    return updateRecord(MODEL, id, data, settingInclude);
  },

  deactivate(id: string) {
    return deactivateRecord(MODEL, id);
  },
};
