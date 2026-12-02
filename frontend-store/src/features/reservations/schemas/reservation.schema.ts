import { z } from "zod";

export const reservationSchema = z.object({
  customerId: z.string().min(1, "Customer is required"),
  productId: z.string().min(1, "Product is required"),
  quantity: z.coerce.number().positive("Quantity must be greater than zero"),
  status: z.string().default("pending"),
  reservedUntil: z.string().optional(),
  notes: z.string().optional(),
});

export type ReservationFormValues = z.infer<typeof reservationSchema>;
