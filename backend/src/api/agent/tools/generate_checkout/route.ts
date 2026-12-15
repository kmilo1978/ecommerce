import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { prepareCheckoutForCart } from "../../../../lib/aura-commerce";

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const body = (req.body || {}) as {
    cart_id?: string;
    email?: string;
    first_name?: string;
    last_name?: string;
    phone?: string;
    address_1?: string;
    city?: string;
    shipping_option_id?: string;
    complete_order?: boolean;
    payment_mode?: "prepaid" | "cod_full" | "cod_advance";
    advance_percent?: number;
    gateway_used?: string;
  };

  if (!body.cart_id) {
    return res
      .status(400)
      .json({ ok: false, message: "El campo 'cart_id' es obligatorio." });
  }

  try {
    const result = await prepareCheckoutForCart(req.scope, {
      cartId: body.cart_id,
      email: body.email,
      firstName: body.first_name,
      lastName: body.last_name,
      phone: body.phone,
      address1: body.address_1,
      city: body.city,
      shippingOptionId: body.shipping_option_id,
      completeOrder: Boolean(body.complete_order),
      paymentMode: body.payment_mode,
      advancePercent: body.advance_percent,
      gatewayUsed: body.gateway_used,
    });
    return res.json({
      ok: true,
      test_environment: true,
      payment_provider: body.gateway_used || "pp_system_default",
      ...result,
    });
  } catch (err) {
    return res.status(400).json({
      ok: false,
      message: err instanceof Error ? err.message : "Error preparando checkout",
    });
  }
}
