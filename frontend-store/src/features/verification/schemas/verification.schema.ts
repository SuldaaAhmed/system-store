import { z } from "zod";

export const verificationItemSchema = z.object({
  productId: z.string().min(1, "Product is required"),
  expectedQuantity: z.coerce.number().min(0),
  countedQuantity: z.coerce.number().min(0),
  notes: z.string().optional(),
});

export const verificationSchema = z.object({
  referenceNumber: z.string().optional(),
  notes: z.string().optional(),
  items: z.array(verificationItemSchema).min(1, "Add at least one item"),
});

export type VerificationFormValues = z.infer<typeof verificationSchema>;
