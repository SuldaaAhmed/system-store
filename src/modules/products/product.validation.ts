import type {
  CreateProductInput,
  UpdateProductInput,
  ProductListQuery,
} from "./product.types";

const ALLOWED_CREATE_FIELDS = [
  "name",
  "categoryId",
  "unit",
  "minimumStock",
];

const ALLOWED_UPDATE_FIELDS = [
  "name",
  "categoryId",
  "unit",
  "minimumStock",
  "status",
];

function asObject(input: unknown): Record<string, unknown> {
  if (
    input === null ||
    typeof input !== "object" ||
    Array.isArray(input)
  ) {
    throw new Error("Invalid request data.");
  }

  return input as Record<string, unknown>;
}

function rejectUnknownFields(
  input: Record<string, unknown>,
  allowed: string[]
) {
  const unknownFields = Object.keys(input).filter(
    (key) => !allowed.includes(key)
  );

  if (unknownFields.length > 0) {
    throw new Error(
      `Unknown fields: ${unknownFields.join(", ")}`
    );
  }
}

function validateName(value: unknown): string {
  if (typeof value !== "string") {
    throw new Error("Product name is required.");
  }

  const name = value.trim();

  if (name.length < 2 || name.length > 120) {
    throw new Error(
      "Product name must be between 2 and 120 characters."
    );
  }

  return name;
}

function validateCategoryId(value: unknown): string {
  if (typeof value !== "string" || !value.trim()) {
    throw new Error("Category is required.");
  }

  return value.trim();
}

function validateUnit(value: unknown): string {
  if (typeof value !== "string") {
    throw new Error("Unit must be a string.");
  }

  const unit = value.trim();

  if (!unit || unit.length > 30) {
    throw new Error(
      "Unit must be between 1 and 30 characters."
    );
  }

  return unit;
}

function validateMinimumStock(value: unknown): number {
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 0
  ) {
    throw new Error(
      "Minimum stock must be a non-negative integer."
    );
  }

  return value;
}

function validateStatus(value: unknown): "ACTIVE" | "INACTIVE" {
  if (value !== "ACTIVE" && value !== "INACTIVE") {
    throw new Error("Invalid product status.");
  }

  return value;
}

export function validateId(id: unknown): string {
  if (typeof id !== "string" || !id.trim()) {
    throw new Error("Product ID is required.");
  }

  return id.trim();
}

export function validateCreate(
  input: unknown
): CreateProductInput {
  const data = asObject(input);

  rejectUnknownFields(data, ALLOWED_CREATE_FIELDS);

  const result: CreateProductInput = {
    name: validateName(data.name),
    categoryId: validateCategoryId(data.categoryId),
  };

  if (data.unit !== undefined) {
    result.unit = validateUnit(data.unit);
  }

  if (data.minimumStock !== undefined) {
    result.minimumStock = validateMinimumStock(
      data.minimumStock
    );
  }

  return result;
}

export function validateUpdate(
  input: unknown
): UpdateProductInput {
  const data = asObject(input);

  rejectUnknownFields(data, ALLOWED_UPDATE_FIELDS);

  if (Object.keys(data).length === 0) {
    throw new Error("At least one field is required.");
  }

  const result: UpdateProductInput = {};

  if (data.name !== undefined) {
    result.name = validateName(data.name);
  }

  if (data.categoryId !== undefined) {
    result.categoryId = validateCategoryId(
      data.categoryId
    );
  }

  if (data.unit !== undefined) {
    result.unit = validateUnit(data.unit);
  }

  if (data.minimumStock !== undefined) {
    result.minimumStock = validateMinimumStock(
      data.minimumStock
    );
  }

  if (data.status !== undefined) {
    result.status = validateStatus(data.status);
  }

  return result;
}

export function validateListQuery(
  query: Record<string, unknown>
): ProductListQuery {
  const page = Number(query.page ?? 1);
  const limit = Number(query.limit ?? 20);

  if (!Number.isInteger(page) || page < 1) {
    throw new Error("Page must be a positive integer.");
  }

  if (
    !Number.isInteger(limit) ||
    limit < 1 ||
    limit > 100
  ) {
    throw new Error(
      "Limit must be between 1 and 100."
    );
  }

  const result: ProductListQuery = {
    page,
    limit,
  };

  if (typeof query.search === "string") {
    result.search = query.search.trim();
  }

  if (typeof query.categoryId === "string") {
    result.categoryId = query.categoryId.trim();
  }

  if (query.status !== undefined) {
    result.status = validateStatus(query.status);
  }

  return result;
}