import { z } from "zod";
import { issueAvailableStock } from "./stock-calculation.service";

const item = z.object({
  productId: z.string().trim().min(1),
  quantity: z.number().int().positive().max(2147483647),
});

export const customerStockItems = z.array(item).min(1).refine(
  items => new Set(items.map(i => i.productId)).size === items.length,
  "Select each product only once."
);

export async function issueCustomerItems(
  tx: Parameters<typeof issueAvailableStock>[0],
  items: z.infer<typeof customerStockItems>
) {
  const movements = [];
  // Lock inventory in a consistent order across concurrent orders.
  for (const line of [...items].sort((a, b) => a.productId.localeCompare(b.productId))) {
    const balance = await issueAvailableStock(tx, line.productId, line.quantity);
    movements.push({ ...line, ...balance });
  }
  return movements;
}
