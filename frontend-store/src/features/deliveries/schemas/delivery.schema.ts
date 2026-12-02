import { z } from "zod";

export const deliverySchema = z.object({
  customerName: z.string().min(1, "Customer name is required"),
  customerPhone: z.string().optional(),
  address: z.string().min(1, "Address is required"),
  status: z.string().default("pending"),
  deliveryStaffId: z.string().optional(),
  scheduledDate: z.string().optional(),
  notes: z.string().optional(),
});

export const deliveryStaffSchema = z.object({
  name: z.string().min(1, "Name is required"),
  phone: z.string().min(1, "Phone is required"),
  email: z.string().email().optional().or(z.literal("")),
  vehicleNumber: z.string().optional(),
  isActive: z.boolean().default(true),
});

export type DeliveryFormValues = z.infer<typeof deliverySchema>;
export type DeliveryStaffFormValues = z.infer<typeof deliveryStaffSchema>;
