export const customerInclude = { _count: { select: { stockIns: true, stockOuts: true, reservations: true } } } as const;

export function mapCustomer(record: any) {
  if (!record) return null;
  const { passwordHash, ...safe } = record;
  return safe;
}

export function mapCustomerList(records: any[]) {
  return records.map(mapCustomer);
}