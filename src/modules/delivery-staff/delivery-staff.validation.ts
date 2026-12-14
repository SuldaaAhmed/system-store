
import {
  asRecord,
  cleanString,
  enumValue,
  pick,
} from "@/modules/module-kit";

import type {
  DeliveryStaffInput,
  DeliveryStaffUpdateInput,
} from "./delivery-staff.types";

const STAFF_STATUSES = ["ACTIVE", "INACTIVE"] as const;

export function validateCreate(value: unknown): DeliveryStaffInput {
  const body = asRecord(value);

  return {
    fullName: cleanString(body.fullName, "fullName", 160),
    phone: cleanString(body.phone, "phone", 40),
    status: enumValue(
      body.status ?? "ACTIVE",
      STAFF_STATUSES,
      "status"
    ),
  };
}

export function validateUpdate(
  value: unknown
): DeliveryStaffUpdateInput {
  const body = asRecord(value);

  const allowed = pick(body, [
    "fullName",
    "phone",
    "status",
  ] as const);

  if (Object.keys(allowed).length === 0) {
    throw new Error("At least one valid field is required.");
  }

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

  if ("status" in allowed) {
    allowed.status = enumValue(
      allowed.status,
      STAFF_STATUSES,
      "status"
    );
  }

  return allowed;
}
