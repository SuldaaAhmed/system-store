import type {
  InventoryListQuery,
  InventoryHistoryQuery,
} from "./inventory.types";

import type {
  StockMovementType,
  MovementDirection,
  RecordStatus,
} from "@prisma/client";

function parseObject(
  input: unknown
): Record<string, unknown> {
  if (
    input === null ||
    typeof input !== "object" ||
    Array.isArray(input)
  ) {
    throw new Error("Invalid query parameters.");
  }

  return input as Record<string, unknown>;
}

function parsePositiveInteger(
  value: unknown,
  defaultValue: number,
  maximum?: number
): number {
  if (value === undefined || value === null || value === "") {
    return defaultValue;
  }

  const parsed = Number(value);

  if (!Number.isInteger(parsed) || parsed < 1) {
    throw new Error("Value must be a positive integer.");
  }

  if (maximum && parsed > maximum) {
    throw new Error(`Value cannot exceed ${maximum}.`);
  }

  return parsed;
}

function parseDate(
  value: unknown,
  fieldName: string
): Date | undefined {
  if (value === undefined || value === null || value === "") {
    return undefined;
  }

  if (typeof value !== "string") {
    throw new Error(`${fieldName} must be a valid date.`);
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    throw new Error(`${fieldName} is invalid.`);
  }

  return date;
}

function parseBoolean(
  value: unknown,
  fieldName: string
): boolean | undefined {
  if (value === undefined || value === null || value === "") {
    return undefined;
  }

  if (value === true || value === "true") {
    return true;
  }

  if (value === false || value === "false") {
    return false;
  }

  throw new Error(`${fieldName} must be true or false.`);
}

function parseStatus(value: unknown): RecordStatus | undefined {
  if (value === undefined || value === null || value === "") {
    return undefined;
  }

  if (value !== "ACTIVE" && value !== "INACTIVE") {
    throw new Error("Invalid product status.");
  }

  return value;
}

function parseMovementType(
  value: unknown
): StockMovementType | undefined {
  if (value === undefined || value === null || value === "") {
    return undefined;
  }

  const allowed: string[] = [
    "STOCK_IN",
    "STOCK_OUT",
    "ADJUSTMENT_IN",
    "ADJUSTMENT_OUT",
    "DAMAGED_OUT",
  ];

  if (typeof value !== "string" || !allowed.includes(value)) {
    throw new Error("Invalid stock movement type.");
  }

  return value as StockMovementType;
}

function parseDirection(
  value: unknown
): MovementDirection | undefined {
  if (value === undefined || value === null || value === "") {
    return undefined;
  }

  if (value !== "IN" && value !== "OUT") {
    throw new Error("Invalid movement direction.");
  }

  return value as MovementDirection;
}

export function validateId(id: unknown): string {
  if (typeof id !== "string" || !id.trim()) {
    throw new Error("ID is required.");
  }

  return id.trim();
}

export function validateInventoryQuery(
  input: unknown
): InventoryListQuery {
  const query = parseObject(input);

  const page = parsePositiveInteger(query.page, 1);
  const limit = parsePositiveInteger(query.limit, 20, 100);

  const result: InventoryListQuery = {
    page,
    limit,
  };

  if (typeof query.search === "string") {
    result.search = query.search.trim();
  }

  if (typeof query.categoryId === "string") {
    result.categoryId = query.categoryId.trim();
  }

  const status = parseStatus(query.status);

  if (status) {
    result.status = status;
  }

  const lowStock = parseBoolean(query.lowStock, "lowStock");
  const outOfStock = parseBoolean(
    query.outOfStock,
    "outOfStock"
  );

  if (lowStock !== undefined) {
    result.lowStock = lowStock;
  }

  if (outOfStock !== undefined) {
    result.outOfStock = outOfStock;
  }

  if (result.lowStock && result.outOfStock) {
    throw new Error(
      "lowStock and outOfStock cannot both be true."
    );
  }

  return result;
}

export function validateHistoryQuery(
  input: unknown
): InventoryHistoryQuery {
  const query = parseObject(input);

  const result: InventoryHistoryQuery = {
    page: parsePositiveInteger(query.page, 1),
    limit: parsePositiveInteger(query.limit, 20, 100),
  };

  if (typeof query.productId === "string") {
    result.productId = validateId(query.productId);
  }

  const movementType = parseMovementType(query.movementType);

  if (movementType) {
    result.movementType = movementType;
  }

  const direction = parseDirection(query.direction);

  if (direction) {
    result.direction = direction;
  }

  const startDate = parseDate(query.startDate, "startDate");
  const endDate = parseDate(query.endDate, "endDate");

  if (startDate) {
    result.startDate = startDate;
  }

  if (endDate) {
    result.endDate = endDate;
  }

  if (
    startDate &&
    endDate &&
    startDate.getTime() > endDate.getTime()
  ) {
    throw new Error(
      "startDate cannot be later than endDate."
    );
  }

  return result;
}