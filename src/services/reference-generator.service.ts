import { generateReferenceNumber, type ReferenceClient } from "@/lib/reference-number";

export const referenceGenerators = {
  stockIn: (db?: ReferenceClient) => generateReferenceNumber("STOCK_IN", db),
  stockOut: (db?: ReferenceClient) => generateReferenceNumber("STOCK_OUT", db),
  delivery: (db?: ReferenceClient) => generateReferenceNumber("DELIVERY", db),
  reservation: (db?: ReferenceClient) => generateReferenceNumber("RESERVATION", db),
} as const;

export type ReferenceGeneratorType = keyof typeof referenceGenerators;

export async function generateModuleReference(
  type: ReferenceGeneratorType,
  db?: ReferenceClient,
): Promise<string> {
  return referenceGenerators[type](db);
}