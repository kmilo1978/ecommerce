import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import {
  addItemsToCart,
  createAndPopulateCart,
  findProductOrVariant,
} from "../../../../lib/aura-commerce";

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const body = (req.body || {}) as {
    cart_id?: string;
    variant_id?: string;
    sku?: string;
    identifier?: string;
    variant?: string;
    quantity?: number;
    items?: {
      variant_id?: string;
      sku?: string;
      identifier?: string;
      variant?: string;
      quantity?: number;
    }[];
  };

  const rawList = body.items?.length
    ? body.items
    : [
        {
          variant_id: body.variant_id,
          sku: body.sku,
          identifier: body.identifier,
          variant: body.variant,
          quantity: body.quantity || 1,
        },
      ];

  const resolved: { variant_id: string; quantity: number }[] = [];
  for (const entry of rawList) {
    if (entry.variant_id) {
      resolved.push({
        variant_id: entry.variant_id,
        quantity: Math.max(1, Number(entry.quantity || 1)),
      });
    } else {
      const target = entry.sku || entry.identifier || "";
      if (target) {
        const found = await findProductOrVariant(
          req.scope,
          target,
          entry.variant
        );
        if (found) {
          resolved.push({
            variant_id: found.variant.id,
            quantity: Math.max(1, Number(entry.quantity || 1)),
          });
        }
      }
    }
  }

  if (!resolved.length) {
    return res.status(400).json({
      ok: false,
      message: "No se pudo resolver ninguna variante válida para agregar al carrito.",
    });
  }

  const cart = body.cart_id
    ? await addItemsToCart(req.scope, body.cart_id, resolved)
    : await createAndPopulateCart(req.scope, resolved);

  return res.json({ ok: true, cart });
}
