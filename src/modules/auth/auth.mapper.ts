export const authInclude = {} as const;

export function mapAuth(record: any) {
  if (!record) return null;
  const { passwordHash, ...safe } = record;
  return safe;
}

export function mapAuthList(records: any[]) {
  return records.map(mapAuth);
}