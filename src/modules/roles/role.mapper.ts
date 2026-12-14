
export const roleInclude = {
  permissions: {
    include: {
      permission: true,
    },
  },
  _count: {
    select: {
      users: true,
    },
  },
} as const;

export function mapRole<T>(record: T | null): T | null {
  if (!record) return null;

  return record;
}

export function mapRoleList<T>(records: T[]): T[] {
  return records.map((record) => mapRole(record) as T);
}
