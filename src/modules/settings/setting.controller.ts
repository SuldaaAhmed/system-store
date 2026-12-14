
import { settingService } from "./setting.service";
import type { SettingListQuery } from "./setting.types";

export const settingController = {
  list: (query: SettingListQuery = {}) =>
    settingService.list(query),

  get: () =>
    settingService.get(),

  create: (input: unknown, actorId?: string) =>
    settingService.create(input, actorId),

  update: (id: string, input: unknown) =>
    settingService.update(id, input),

  remove: (id: string) =>
    settingService.remove(id),
};
