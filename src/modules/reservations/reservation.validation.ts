
import {
  asRecord,
  cleanString,
  dateValue,
  optionalString,
  positiveInt,
} from "@/modules/module-kit";

import type {
  ReservationItemInput,
} from "./reservation.types";

function validateItems(value: unknown): ReservationItemInput[] {
  if (!Array.isArray(value) || value.length === 0) {
    throw new Error("At least one reservation item is required.");
  }

  const items: ReservationItemInput[] = [];
  const productIds = new Set<string>();

  for (const item of value) {
    const record = asRecord(item);

    const productId = cleanString(
      record.productId,
      "productId",
      64
    );

    const quantity = positiveInt(
      record.quantity,
      "quantity"
    );

    if (productIds.has(productId)) {
      throw new Error(
        "A product can only appear once in a reservation."
      );
    }

    productIds.add(productId);
    items.push({ productId, quantity });
  }

  return items;
}

export function validateCreate(value: unknown) {
  const body = asRecord(value);

  const customerId = cleanString(
    body.customerId,
    "customerId",
    64
  );

  const items = validateItems(body.items);

  const reservedAt =
    dateValue(body.reservedAt, "reservedAt") ?? new Date();

  const expiresAt =
    body.expiresAt === null
      ? null
      : dateValue(body.expiresAt, "expiresAt") ?? null;

  if (expiresAt && expiresAt <= reservedAt) {
    throw new Error(
      "Expiration date must be later than reservation date."
    );
  }

  return {
    customerId,
    reservedAt,
    expiresAt,
    note: optionalString(body.note, "note", 2000),
    items,
  };
}

export function validateUpdate(value: unknown) {
  const body = asRecord(value);

  const result: {
    customerId?: string;
    expiresAt?: Date | null;
    note?: string | null;
    items?: ReservationItemInput[];
  } = {};

  if (body.customerId !== undefined) {
    result.customerId = cleanString(
      body.customerId,
      "customerId",
      64
    );
  }

  if (body.expiresAt !== undefined) {
    result.expiresAt =
      body.expiresAt === null
        ? null
        : dateValue(body.expiresAt, "expiresAt");

    if (result.expiresAt === undefined) {
      throw new Error("Invalid expiration date.");
    }

    if (
      result.expiresAt !== null &&
      result.expiresAt <= new Date()
    ) {
      throw new Error(
        "Expiration date must be in the future."
      );
    }
  }

  if (body.note !== undefined) {
    result.note = optionalString(
      body.note,
      "note",
      2000
    );
  }

  if (body.items !== undefined) {
    result.items = validateItems(body.items);
  }

  if (Object.keys(result).length === 0) {
    throw new Error(
      "At least one field must be provided for update."
    );
  }

  return result;
}

export function validateId(value: unknown) {
  return cleanString(value, "id", 64);
}
