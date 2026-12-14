
export const activitylogInclude = { user: { select: { id: true, name: true, username: true } } } as const;

export function mapActivityLog(record: any) {
  if (!record) return null;
  const { passwordHash, ...safe } = record;
  return safe;
}

export function mapActivityLogList(records: any[]) {
  return records.map(mapActivityLog);
}
