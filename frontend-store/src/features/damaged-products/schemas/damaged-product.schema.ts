import { z } from "zod";

export const damagedProductSchema = z.object({
  productId: z.string().min(1, "Product is required"),
  quantity: z.coerce.number().positive("Quantity must be greater than zero"),
  reason: z.string().min(1, "Reason is required"),
  status: z.string().default("pending"),
});

export type DamagedProductFormValues = z.infer<typeof damagedProductSchema>;
