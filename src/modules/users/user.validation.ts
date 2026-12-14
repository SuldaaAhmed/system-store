
import {
  asRecord,
  cleanString,
  enumValue,
  pick,
} from "@/modules/module-kit";

import type {
  UserInput,
  UserUpdateInput,
} from "./user.types";

const USER_STATUSES = ["ACTIVE", "INACTIVE"] as const;

function optionalNullableString(
  value: unknown,
  field: string,
  maxLength: number
): string | null {
  if (value === null || value === undefined) {
    return null;
  }

  if (typeof value !== "string") {
    throw new Error(`${field} must be a string.`);
  }

  const trimmed = value.trim();

  if (!trimmed) {
    return null;
  }

  return cleanString(trimmed, field, maxLength);
}

function validateEmail(value: unknown): string | null {
  const email = optionalNullableString(value, "email", 160);

  if (email === null) return null;

  const normalized = email.toLowerCase();

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
    throw new Error("Please provide a valid email address.");
  }

  return normalized;
}

function validateUsername(value: unknown): string | null {
  const username = optionalNullableString(value, "username", 60);

  if (username === null) return null;

  return username.toLowerCase();
}

export function validateCreate(value: unknown): UserInput {
  const body = asRecord(value);

  const username = validateUsername(body.username);
  const email = validateEmail(body.email);

  if (!username && !email) {
    throw new Error("Username or email is required.");
  }

  if (typeof body.password !== "string" || body.password.length < 10) {
    throw new Error("Password must contain at least 10 characters.");
  }

  const result: UserInput = {
    name: optionalNullableString(body.name, "name", 160),
    username,
    email,
    password: body.password,
    roleId:
      body.roleId === null || body.roleId === undefined
        ? null
        : cleanString(body.roleId, "roleId", 64),
    status: enumValue(
      body.status ?? "ACTIVE",
      USER_STATUSES,
      "status"
    ),
  };

  return result;
}

export function validateUpdate(value: unknown): UserUpdateInput {
  const body = asRecord(value);

  const allowed = pick(body, [
    "name",
    "username",
    "email",
    "roleId",
    "status",
  ] as const);

  if (Object.keys(allowed).length === 0) {
    throw new Error("At least one valid field is required.");
  }

  const result: UserUpdateInput = {};

  if ("name" in allowed) {
    result.name = optionalNullableString(
      allowed.name,
      "name",
      160
    );
  }

  if ("username" in allowed) {
    result.username = validateUsername(allowed.username);
  }

  if ("email" in allowed) {
    result.email = validateEmail(allowed.email);
  }

  if ("roleId" in allowed) {
    result.roleId =
      allowed.roleId === null
        ? null
        : cleanString(allowed.roleId, "roleId", 64);
  }

  if ("status" in allowed) {
    result.status = enumValue(
      allowed.status,
      USER_STATUSES,
      "status"
    );
  }

  return result;
}

export function validateId(value: unknown): string {
  return cleanString(value, "id", 64);
}
