import { z } from "zod";

export const invoiceNumber = z.string().trim().max(60).nullish().transform(value => value || null);
