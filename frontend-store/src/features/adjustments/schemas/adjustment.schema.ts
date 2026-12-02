import { z } from "zod";

export const adjustmentSchema = z.object({
  productId: z.string().min(1, "Product is required"),
  type: z.enum(["increase", "decrease"]),
  quantity: z.coerce.number().positive("Quantity must be greater than zero"),
  reason: z.string().min(1, "Reason is required"),
  status: z.string().default("pending"),
});

export type AdjustmentFormValues = z.infer<typeof adjustmentSchema>;
