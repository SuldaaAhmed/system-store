export const adjustmentInclude = { createdBy: { select: { id: true, name: true, username: true } }, approvedBy: { select: { id: true, name: true, username: true } }, items: { include: { product: { select: { id: true, name: true, unit: true } } } } } as const;

export function mapAdjustment(record: any) {
  if (!record) return null;
  const { passwordHash, ...safe } = record;
  return safe;
}

export function mapAdjustmentList(records: any[]) {
  return records.map(mapAdjustment);
}