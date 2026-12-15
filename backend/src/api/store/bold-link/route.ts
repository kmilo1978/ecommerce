import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { createBoldPaymentLinkForCart } from "../../../lib/aura-commerce";

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const body = (req.body || {}) as {
    cart_id?: string;
    description?: string;
    payment_mode?: "prepaid" | "cod_advance";
    advance_percent?: number;
  };
  if (!body.cart_id) {
    return res
      .status(400)
      .json({ ok: false, message: "El campo 'cart_id' es obligatorio." });
  }

  try {
    const result = await createBoldPaymentLinkForCart(
      req.scope,
      body.cart_id,
      body.description,
      {
        paymentMode: body.payment_mode,
        advancePercent: body.advance_percent,
      }
    );
    return res.json(result);
  } catch (err) {
    return res.status(400).json({
      ok: false,
      message:
        err instanceof Error
          ? err.message
          : "No fue posible generar el Link de Pago en Bold.",
    });
  }
}
