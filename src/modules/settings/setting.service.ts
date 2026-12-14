
import { prisma } from "@/lib/prisma";
import { settingRepository } from "./setting.repository";

import {
  validateCreate,
  validateUpdate,
} from "./setting.validation";

import type { SettingListQuery } from "./setting.types";

const DEFAULT_SETTING_ID = "default";

export const settingService = {
  /**
   * Get settings list.
   */
  async list(query: SettingListQuery = {}) {
    return settingRepository.list(query);
  },

  /**
   * Get the single store settings record.
   * Automatically creates default settings if missing.
   */
  async get() {
    const defaults = validateCreate({});

    return prisma.storeSettings.upsert({
      where: {
        id: DEFAULT_SETTING_ID,
      },

      create: {
        id: DEFAULT_SETTING_ID,
        ...defaults,
      },

      update: {},
    });
  },

  /**
   * Create is disabled because settings are a singleton.
   */
  async create(
    _input: unknown,
    _actorId?: string
  ) {
    throw new Error(
      "Store settings are a singleton record. Use update instead."
    );
  },

  /**
   * Update the single store settings record.
   */
  async update(
    _id: string,
    input: unknown
  ) {
    const data = validateUpdate(input);

    return prisma.storeSettings.upsert({
      where: {
        id: DEFAULT_SETTING_ID,
      },

      create: {
        id: DEFAULT_SETTING_ID,
        ...validateCreate(input),
      },

      update: data,
    });
  },

  /**
   * Settings cannot be deleted.
   */
  async remove(_id: string) {
    throw new Error(
      "Store settings cannot be deleted."
    );
  },
};
