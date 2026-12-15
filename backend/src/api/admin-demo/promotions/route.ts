import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import {
  createDemoPromotion,
  listDemoPromotions,
} from "../../../lib/aura-commerce";

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const promotions = await listDemoPromotions(req.scope);
  return res.json({ ok: true, promotions });
}

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const body = (req.body || {}) as {
    code?: string;
    discount_type?: "percentage" | "fixed";
    value?: number;
    title?: string;
    description?: string;
    is_featured_in_cart?: boolean;
    status?: "active" | "inactive" | "draft";
  };

  if (!body.code || !body.value) {
    return res.status(400).json({
      ok: false,
      message: "Los campos 'code' y 'value' son obligatorios.",
    });
  }

  try {
    const promotion = await createDemoPromotion(req.scope, {
      code: body.code,
      discount_type: body.discount_type === "fixed" ? "fixed" : "percentage",
      value: Number(body.value),
      title: body.title,
      description: body.description,
      is_featured_in_cart: body.is_featured_in_cart ?? true,
      status: body.status || "active",
    });
    return res.status(201).json({ ok: true, promotion });
  } catch (err) {
    return res.status(400).json({
      ok: false,
      message:
        err instanceof Error ? err.message : "No se pudo crear la promoción.",
    });
  }
}
