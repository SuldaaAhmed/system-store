
export const settingInclude = {} as const;

export function mapSetting(record: any) {
  if (!record) return null;

  return record;
}

export function mapSettingList(records: any[]) {
  return records.map(mapSetting);
}
