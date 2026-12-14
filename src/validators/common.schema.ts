import { z } from "zod";

export const idSchema = z
  .string()
  .trim()
  .min(1, "ID is required.")
  .max(191, "ID is too long.");

export const nameSchema = z
  .string()
  .trim()
  .min(1, "Name is required.")
  .max(150, "Name must not exceed 150 characters.");

export const optionalTextSchema = z
  .string()
  .trim()
  .max(2000, "Text must not exceed 2000 characters.")
  .optional()
  .nullable();

export const positiveIntegerSchema = z
  .number()
  .int("Value must be a whole number.")
  .positive("Value must be greater than zero.");

export const nonNegativeIntegerSchema = z
  .number()
  .int("Value must be a whole number.")
  .min(0, "Value cannot be negative.");

export const recordStatusSchema = z.enum(["ACTIVE", "INACTIVE"]);

export const dateSchema = z.coerce.date();

export const optionalDateSchema = z
  .union([z.coerce.date(), z.null()])
  .optional();

export const phoneSchema = z
  .string()
  .trim()
  .min(3, "Phone number is required.")
  .max(40, "Phone number is too long.");

export const emailSchema = z
  .string()
  .trim()
  .email("Enter a valid email address.")
  .max(254)
  .optional()
  .nullable();