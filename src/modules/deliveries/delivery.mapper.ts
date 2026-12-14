export const deliveryInclude = { deliveryStaff: { select: { id: true, fullName: true, phone: true } }, stockOut: { include: { customer: true, items: { include: { product: true } } } } } as const;

export function mapDelivery(record: any) {
  if (!record) return null;
  const { passwordHash, ...safe } = record;
  return safe;
}

export function mapDeliveryList(records: any[]) {
  return records.map(mapDelivery);
}