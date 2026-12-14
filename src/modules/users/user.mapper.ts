
export const userInclude = {
  role: {
    include: {
      permissions: {
        include: {
          permission: true,
        },
      },
    },
  },
} as const;

export function mapUser(record: any) {
  if (!record) return null;

  const { passwordHash, ...safe } = record;

  return safe;
}

export function mapUserList(records: any[]) {
  return records.map(mapUser);
}

export function mapUserPage(result: any) {
  if (Array.isArray(result)) {
    return mapUserList(result);
  }

  if (!result || typeof result !== "object") {
    return result;
  }

  for (const key of ["data", "items", "records"]) {
    if (Array.isArray(result[key])) {
      return {
        ...result,
        [key]: mapUserList(result[key]),
      };
    }
  }

  return result;
}
