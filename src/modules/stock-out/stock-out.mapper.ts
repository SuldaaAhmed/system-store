export const stockoutInclude = { recordedBy: { select: { id: true, name: true } }, customer: true, items: { include: { product: true } }, delivery: { include: { deliveryStaff: true } } } as const;

export function mapStockOut(record: any) {
  if (!record) return null;
  const { passwordHash, ...safe } = record;
  return safe;
}

export function mapStockOutList(records: any[]) {
  return records.map(mapStockOut);
}
