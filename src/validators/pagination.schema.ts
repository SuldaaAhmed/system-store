
import { z } from "zod";

// ==========================================
// PAGINATION CONSTANTS
// ==========================================

export const PAGINATION_DEFAULTS = {
  page: 1,
  limit: 10,
  maxLimit: 100,
} as const;

// ==========================================
// OPTIONAL STRING SCHEMA
// ==========================================

const optionalStringSchema = z.preprocess(
  (value) => {
    if (typeof value !== "string") {
      return value;
    }

    const trimmed = value.trim();

    return trimmed === "" ? undefined : trimmed;
  },
  z.string().optional()
);

// ==========================================
// PAGE SCHEMA
// ==========================================

const pageSchema = z.preprocess(
  (value) => {
    if (value === "" || value === null || value === undefined) {
      return PAGINATION_DEFAULTS.page;
    }

    return value;
  },
  z.coerce
    .number()
    .int("Page must be a whole number.")
    .min(1, "Page must be at least 1.")
    .default(PAGINATION_DEFAULTS.page)
);

// ==========================================
// LIMIT SCHEMA
// ==========================================

const limitSchema = z.preprocess(
  (value) => {
    if (value === "" || value === null || value === undefined) {
      return PAGINATION_DEFAULTS.limit;
    }

    return value;
  },
  z.coerce
    .number()
    .int("Limit must be a whole number.")
    .min(1, "Limit must be at least 1.")
    .max(
      PAGINATION_DEFAULTS.maxLimit,
      `Limit cannot exceed ${PAGINATION_DEFAULTS.maxLimit}.`
    )
    .default(PAGINATION_DEFAULTS.limit)
);

// ==========================================
// SORT ORDER SCHEMA
// ==========================================

const sortOrderSchema = z.preprocess(
  (value) => {
    if (value === "" || value === null || value === undefined) {
      return "desc";
    }

    return typeof value === "string" ? value.toLowerCase() : value;
  },
  z.enum(["asc", "desc"]).default("desc")
);

// ==========================================
// PAGINATION SCHEMA
// ==========================================

export const paginationSchema = z.object({
  page: pageSchema,

  limit: limitSchema,

  search: optionalStringSchema,

  status: optionalStringSchema,

  sortBy: optionalStringSchema,

  sortOrder: sortOrderSchema,
});

// ==========================================
// TYPES
// ==========================================

export type PaginationInput = z.input<typeof paginationSchema>;

export type PaginationQuery = z.infer<typeof paginationSchema>;
