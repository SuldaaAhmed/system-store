// report mapper

export const reportInclude = {} as const;

export function mapReport(record: any) {
  if (!record) return null;
  const { passwordHash, ...safe } = record;
  return safe;
}

export function mapReportList(records: any[]) {
  return records.map(mapReport);
}
