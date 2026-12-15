import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { getCartUpsellWithMeta } from "../../../lib/aura-commerce";

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const cartId =
    typeof req.query.cart_id === "string" ? req.query.cart_id : undefined;
  const upsell = await getCartUpsellWithMeta(req.scope, cartId);
  return res.json({
    ok: true,
    ...upsell,
  });
}
