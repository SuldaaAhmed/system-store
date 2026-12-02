import { z } from "zod";

export const userSchema = z.object({
  name: z.string().min(1, "Name is required"),
  email: z.string().email("Enter a valid email"),
  phone: z.string().optional(),
  roleId: z.string().min(1, "Role is required"),
  status: z.string().default("active"),
  password: z.string().min(6, "Password must be at least 6 characters").optional(),
});

export type UserFormValues = z.infer<typeof userSchema>;
