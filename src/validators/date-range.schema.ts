
import { z } from "zod";

// ==========================================
// DATE FIELD SCHEMA
// ==========================================

const dateFieldSchema = z.preprocess(
  (value) => {
    if (value === "" || value === null || value === undefined) {
      return undefined;
    }

    return value;
  },
  z.coerce.date().optional()
);

// ==========================================
// DATE RANGE SCHEMA
// ==========================================

export const dateRangeSchema = z
  .object({
    startDate: dateFieldSchema,
    endDate: dateFieldSchema,
  })
  .superRefine((data, ctx) => {
    if (
      data.startDate &&
      data.endDate &&
      data.startDate > data.endDate
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["endDate"],
        message: "End date must be after or equal to start date.",
      });
    }
  });

// ==========================================
// DATE RANGE QUERY SCHEMA
// ==========================================

export const dateRangeQuerySchema = dateRangeSchema;

// ==========================================
// TYPES
// ==========================================

export type DateRangeInput = z.input<typeof dateRangeSchema>;

export type DateRange = z.infer<typeof dateRangeSchema>;
