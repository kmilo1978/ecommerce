import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import {
  createAndPopulateCart,
  findProductOrVariant,
} from "../../../../lib/aura-commerce";

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const body = (req.body || {}) as {
    email?: string;
    items?: { variant_id?: string; sku?: string; quantity?: number }[];
  };

  const resolvedItems: { variant_id: string; quantity: number }[] = [];
  for (const item of body.items || []) {
    if (item.variant_id) {
      resolvedItems.push({
        variant_id: item.variant_id,
        quantity: Math.max(1, Number(item.quantity || 1)),
      });
    } else if (item.sku) {
      const found = await findProductOrVariant(req.scope, item.sku);
      if (found) {
        resolvedItems.push({
          variant_id: found.variant.id,
          quantity: Math.max(1, Number(item.quantity || 1)),
        });
      }
    }
  }

  const cart = await createAndPopulateCart(
    req.scope,
    resolvedItems,
    body.email
  );
  return res.json({ ok: true, cart });
}
