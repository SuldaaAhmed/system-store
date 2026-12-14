
import {
  asRecord,
  cleanString,
  enumValue,
  pick,
} from "@/modules/module-kit";

import type {
  RoleInput,
  RoleUpdateInput,
  RoleStatus,
} from "./role.types";

const ROLE_STATUSES = ["ACTIVE", "INACTIVE"] as const;

function validateDescription(value: unknown): string | null {
  if (value === null) return null;

  return cleanString(value, "description", 500);
}

export function validateCreate(value: unknown): RoleInput {
  const body = asRecord(value);

  const name = cleanString(body.name, "name", 100);

  if (name.toLowerCase() === "super admin") {
    throw new Error("Super Admin role cannot be created manually.");
  }

  const result: RoleInput = {
    name,
    status: enumValue(
      body.status ?? "ACTIVE",
      ROLE_STATUSES,
      "status"
    ) as RoleStatus,
  };

  if (body.description !== undefined) {
    result.description = validateDescription(body.description);
  }

  return result;
}

export function validateUpdate(value: unknown): RoleUpdateInput {
  const body = asRecord(value);

  const allowed = pick(body, [
    "name",
    "description",
    "status",
  ] as const);

  if (Object.keys(allowed).length === 0) {
    throw new Error("At least one valid field is required.");
  }

  const result: RoleUpdateInput = {};

  if ("name" in allowed) {
    result.name = cleanString(allowed.name, "name", 100);

    if (result.name.toLowerCase() === "super admin") {
      throw new Error("Super Admin name is protected.");
    }
  }

  if ("description" in allowed) {
    result.description = validateDescription(allowed.description);
  }

  if ("status" in allowed) {
    result.status = enumValue(
      allowed.status,
      ROLE_STATUSES,
      "status"
    ) as RoleStatus;
  }

  return result;
}

export function validatePermissionIds(value: unknown): string[] {
  if (!Array.isArray(value)) {
    throw new Error("permissionIds must be an array.");
  }

  if (value.some((id) => typeof id !== "string" || !id.trim())) {
    throw new Error("Every permission ID must be a valid string.");
  }

  return [...new Set(value.map((id: string) => id.trim()))];
}

export function validateId(value: unknown): string {
  return cleanString(value, "id", 64);
}
