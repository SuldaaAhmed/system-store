import { z } from "zod";

export const stockOutSchema = z.object({
  type: z.string().min(1),
  productId: z.string().min(1, "Product is required"),
  quantity: z.coerce.number().positive("Quantity must be greater than zero"),
  unitPrice: z.coerce.number().min(0).optional(),
  customerId: z.string().optional(),
  notes: z.string().optional(),
});

export type StockOutFormValues = z.infer<typeof stockOutSchema>;
