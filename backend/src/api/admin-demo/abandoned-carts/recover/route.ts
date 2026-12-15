import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { recoverAbandonedCart } from "../../../../lib/aura-commerce";

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const body = (req.body || {}) as {
    cart_id?: string;
    promo_code?: string;
    customer_phone?: string;
    customer_name?: string;
  };

  if (!body.cart_id) {
    return res
      .status(400)
      .json({ ok: false, message: "El campo 'cart_id' es obligatorio." });
  }

  try {
    const recovery = await recoverAbandonedCart(req.scope, {
      cartId: body.cart_id,
      promoCode: body.promo_code,
      customerPhone: body.customer_phone,
      customerName: body.customer_name,
    });
    return res.json({ ok: true, recovery });
  } catch (err) {
    return res.status(400).json({
      ok: false,
      message:
        err instanceof Error
          ? err.message
          : "No se pudo generar la recuperación del carrito.",
    });
  }
}
