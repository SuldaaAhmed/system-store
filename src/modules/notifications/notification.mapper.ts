export const notificationInclude = { user: { select: { id: true, name: true } } } as const;

export function mapNotification(record: any) {
  if (!record) return null;
  const { passwordHash, ...safe } = record;
  return safe;
}

export function mapNotificationList(records: any[]) {
  return records.map(mapNotification);
}
