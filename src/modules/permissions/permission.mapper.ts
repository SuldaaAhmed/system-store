// permission mapper

export const permissionInclude = { roles: { include: { role: true } } } as const;

export function mapPermission(record: any) {
  if (!record) return null;
  const { passwordHash, ...safe } = record;
  return safe;
}

export function mapPermissionList(records: any[]) {
  return records.map(mapPermission);
}
