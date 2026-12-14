
export const deliverystaffInclude = {
  _count: {
    select: {
      deliveries: true,
    },
  },
} as const;

export function mapDeliveryStaff<T extends Record<string, any>>(
  record: T | null
) {
  if (!record) return null;

  const { passwordHash, ...safe } = record;

  return safe;
}

export function mapDeliveryStaffList<T extends Record<string, any>>(
  records: T[]
) {
  return records.map(mapDeliveryStaff);
}
