export const damagedproductInclude = { product: { include: { inventory: true } }, recordedBy: { select: { id: true, name: true } } } as const;

export function mapDamagedProduct(record: any) {
  if (!record) return null;
  const { passwordHash, ...safe } = record;
  return safe;
}

export function mapDamagedProductList(records: any[]) {
  return records.map(mapDamagedProduct);
}