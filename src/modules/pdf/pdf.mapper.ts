// pdf mapper

export const pdfInclude = {} as const;

export function mapPdf(record: any) {
  if (!record) return null;
  const { passwordHash, ...safe } = record;
  return safe;
}

export function mapPdfList(records: any[]) {
  return records.map(mapPdf);
}
