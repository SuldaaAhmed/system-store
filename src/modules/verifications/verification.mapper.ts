// verification mapper

export const verificationInclude = { createdBy: { select: { id: true, name: true } }, reviewedBy: { select: { id: true, name: true } }, approvedBy: { select: { id: true, name: true } }, items: { include: { product: { include: { inventory: true } } } } } as const;

export function mapVerification(record: any) {
  if (!record) return null;
  const { passwordHash, ...safe } = record;
  return safe;
}

export function mapVerificationList(records: any[]) {
  return records.map(mapVerification);
}