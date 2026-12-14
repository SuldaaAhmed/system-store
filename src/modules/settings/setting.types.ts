
import type {
  PageQuery,
  PageResult,
} from "@/modules/module-kit";

export type SettingId = string;

export type SettingListQuery = PageQuery;

export type SettingPage<T = unknown> = PageResult<T>;

export type SettingInput = Record<string, unknown>;

export type SettingRecord =
  Record<string, unknown> & {
    id: string;
  };
