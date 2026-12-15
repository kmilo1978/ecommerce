import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { getCartUpsellWithMeta } from "../../../../lib/aura-commerce";

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const body = (req.body || {}) as { cart_id?: string };
  if (!body.cart_id) {
    return res
      .status(400)
      .json({ ok: false, message: "El campo 'cart_id' es obligatorio." });
  }
  const upsell = await getCartUpsellWithMeta(req.scope, body.cart_id);
  return res.json({ ok: true, ...upsell });
}
