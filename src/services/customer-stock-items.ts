import { z } from "zod";
import { issueAvailableStock } from "./stock-calculation.service";

const item = z.object({
  productId: z.string().trim().min(1),
  quantity: z.number().int().positive().max(2147483647),
  bonusQuantity: z.number().int().nonnegative().max(2147483647).optional(),
  bonusReason: z.string().trim().max(500).nullable().optional(),
}).refine(line => line.quantity + (line.bonusQuantity ?? 0) <= 2147483647 &&
  (!line.bonusQuantity || !!line.bonusReason), "Enter a valid bonus quantity and reason.")
  .transform(line => ({
    productId: line.productId,
    quantity: line.quantity + (line.bonusQuantity ?? 0),
    bonusQuantity: line.bonusQuantity ?? 0,
    bonusReason: line.bonusQuantity ? line.bonusReason! : null,
  }));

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
    movements.push({ productId: line.productId, quantity: line.quantity, ...balance });
  }
  return movements;
}
