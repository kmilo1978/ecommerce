import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { applyOrRemoveCartPromotion } from "../../../../lib/aura-commerce";

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const body = (req.body || {}) as {
    cart_id?: string;
    code?: string;
    action?: "add" | "remove";
  };

  if (!body.cart_id || !body.code) {
    return res.status(400).json({
      ok: false,
      message: "Los campos 'cart_id' y 'code' son obligatorios.",
    });
  }

  try {
    const cart = await applyOrRemoveCartPromotion(
      req.scope,
      body.cart_id,
      body.code,
      body.action === "remove" ? "remove" : "add"
    );
    return res.json({ ok: true, cart });
  } catch (err) {
    return res.status(400).json({
      ok: false,
      message:
        err instanceof Error
          ? err.message
          : "No se pudo ejecutar la promoción.",
    });
  }
}
