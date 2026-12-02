import { z } from "zod";

export const customerSchema = z.object({
  name: z.string().min(1, "Name is required"),
  email: z.string().email("Enter a valid email").optional().or(z.literal("")),
  phone: z.string().min(1, "Phone is required"),
  address: z.string().optional(),
  type: z.string().default("individual"),
  notes: z.string().optional(),
});

export type CustomerFormValues = z.infer<typeof customerSchema>;
