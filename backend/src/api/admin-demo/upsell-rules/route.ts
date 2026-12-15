import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { listUpsellRules, saveUpsellRule } from "../../../lib/aura-commerce";

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const data = await listUpsellRules(req.scope);
  return res.json({
    ok: true,
    ...data,
  });
}

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const body = (req.body || {}) as {
    category_handle?: string;
    mode?: "auto" | "manual";
    selected_product_ids?: string[];
    custom_reason?: string;
  };

  if (!body.category_handle) {
    return res.status(400).json({
      ok: false,
      message: "El campo 'category_handle' es obligatorio.",
    });
  }

  const rule = await saveUpsellRule(req.scope, {
    categoryHandle: body.category_handle,
    mode: body.mode === "manual" ? "manual" : "auto",
    selectedProductIds: body.selected_product_ids || [],
    customReason: body.custom_reason,
  });

  return res.json({ ok: true, rule });
}
