export const stockinInclude = { receivedBy: { select: { id: true, name: true } }, customer: true, items: { include: { product: true } } } as const;

export function mapStockIn(record: any) {
  if (!record) return null;
  const { passwordHash, ...safe } = record;
  return safe;
}

export function mapStockInList(records: any[]) {
  return records.map(mapStockIn);
}
