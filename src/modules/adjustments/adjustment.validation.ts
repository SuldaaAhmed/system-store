
import { asRecord, cleanString, dateValue, enumValue, nonNegativeInt, optionalString, pick, positiveInt } from "@/modules/module-kit";

/** Strict request guards for module-owned commands. Complex state transitions are validated again in the service transaction. */
export function validateCreate(value: unknown) {
  const body = asRecord(value);
  return body;
}
export function validateUpdate(value: unknown) {
  return pick(asRecord(value), ["status", "note", "reason", "expiresAt", "reservedAt", "verificationDate", "deliveredAt", "readAt"]);
}
export function validateId(value: unknown) { return cleanString(value, "id", 64); }
export { dateValue, enumValue, nonNegativeInt, optionalString, positiveInt };
