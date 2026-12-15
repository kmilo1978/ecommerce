import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { recordAbandonedCartHeartbeat } from "../../../../lib/aura-commerce";

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const body = (req.body || {}) as {
    cart_id?: string;
    customer_name?: string;
    customer_phone?: string;
    customer_email?: string;
  };
  if (!body.cart_id) {
    return res
      .status(400)
      .json({ ok: false, message: "El campo 'cart_id' es obligatorio." });
  }

  await recordAbandonedCartHeartbeat(req.scope, {
    cartId: body.cart_id,
    customerName: body.customer_name,
    customerPhone: body.customer_phone,
    customerEmail: body.customer_email,
  });
  return res.json({ ok: true });
}
