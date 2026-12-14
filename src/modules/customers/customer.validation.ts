
import {
  asRecord,
  cleanString,
  enumValue,
  optionalString,
  pick,
} from "@/modules/module-kit";

/**
 * Validate customer ID.
 */
export function validateId(id: unknown): string {
  return cleanString(id, "customerId", 64);
}

/**
 * Validate customer creation data.
 */
export function validateCreate(value: unknown) {
  const body = asRecord(value);

  return {
    fullName: cleanString(body.fullName, "fullName", 160),

    phone: cleanString(body.phone, "phone", 40),

    email: optionalString(body.email, "email", 254),

    address: optionalString(body.address, "address"),

    city: optionalString(body.city, "city", 120),

    customerType: enumValue(
      body.customerType ?? "INDIVIDUAL",
      ["INDIVIDUAL", "BUSINESS"] as const,
      "customerType"
    ),

    status: enumValue(
      body.status ?? "ACTIVE",
      ["ACTIVE", "INACTIVE"] as const,
      "status"
    ),

    notes: optionalString(body.notes, "notes"),
  };
}

/**
 * Validate customer update data.
 */
export function validateUpdate(value: unknown) {
  const body = asRecord(value);

  const allowed = pick(body, [
    "fullName",
    "phone",
    "email",
    "address",
    "city",
    "customerType",
    "status",
    "notes",
  ] as const);

  if ("fullName" in allowed) {
    allowed.fullName = cleanString(
      allowed.fullName,
      "fullName",
      160
    );
  }

  if ("phone" in allowed) {
    allowed.phone = cleanString(
      allowed.phone,
      "phone",
      40
    );
  }

  if ("email" in allowed) {
    allowed.email = optionalString(
      allowed.email,
      "email",
      254
    );
  }

  if ("address" in allowed) {
    allowed.address = optionalString(
      allowed.address,
      "address"
    );
  }

  if ("city" in allowed) {
    allowed.city = optionalString(
      allowed.city,
      "city",
      120
    );
  }

  if ("notes" in allowed) {
    allowed.notes = optionalString(
      allowed.notes,
      "notes"
    );
  }

  if ("customerType" in allowed) {
    allowed.customerType = enumValue(
      allowed.customerType,
      ["INDIVIDUAL", "BUSINESS"] as const,
      "customerType"
    );
  }

  if ("status" in allowed) {
    allowed.status = enumValue(
      allowed.status,
      ["ACTIVE", "INACTIVE"] as const,
      "status"
    );
  }

  return allowed;
}
