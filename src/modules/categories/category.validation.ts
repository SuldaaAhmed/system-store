import { asRecord, cleanString, enumValue, pick } from "@/modules/module-kit";
import type {
  CreateCategoryInput,
  UpdateCategoryInput,
} from "./category.types";

const CATEGORY_STATUSES = ["ACTIVE", "INACTIVE"] as const;

export function validateCreate(value: unknown): CreateCategoryInput {
  const body = asRecord(value);

  const allowed = pick(body, ["name", "status"]);

  if (Object.keys(body).some((key) => !["name", "status"].includes(key))) {
    throw new Error("Category contains unsupported fields.");
  }

  return {
    name: cleanString(allowed.name, "name", 120),
    status:
      allowed.status === undefined
        ? "ACTIVE"
        : enumValue(allowed.status, CATEGORY_STATUSES, "status"),
  };
}

export function validateUpdate(value: unknown): UpdateCategoryInput {
  const body = asRecord(value);

  const allowed = pick(body, ["name", "status"]);

  if (Object.keys(body).some((key) => !["name", "status"].includes(key))) {
    throw new Error("Category contains unsupported fields.");
  }

  if (Object.keys(allowed).length === 0) {
    throw new Error("At least one field is required to update a category.");
  }

  const result: UpdateCategoryInput = {};

  if (allowed.name !== undefined) {
    result.name = cleanString(allowed.name, "name", 120);
  }

  if (allowed.status !== undefined) {
    result.status = enumValue(
      allowed.status,
      CATEGORY_STATUSES,
      "status"
    );
  }

  return result;
}