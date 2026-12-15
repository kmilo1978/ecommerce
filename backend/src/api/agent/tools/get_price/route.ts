import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { findProductOrVariant, formatCop } from "../../../../lib/aura-commerce";

async function handle(req: MedusaRequest, res: MedusaResponse) {
  const input = (req.method === "GET" ? req.query : req.body || {}) as {
    identifier?: string;
    sku?: string;
    variant?: string;
  };
  const target = input.identifier || input.sku || "";
  if (!target) {
    return res
      .status(400)
      .json({ ok: false, message: "Debes indicar identifier o sku." });
  }

  const found = await findProductOrVariant(
    req.scope,
    String(target),
    input.variant ? String(input.variant) : undefined
  );
  if (!found) {
    return res
      .status(404)
      .json({ ok: false, message: `Producto no encontrado: ${target}` });
  }

  return res.json({
    ok: true,
    simulated_demo_data: true,
    product_title: found.product.title,
    variant_id: found.variant.id,
    sku: found.variant.sku,
    currency: "COP",
    price_cop: found.variant.price_cop,
    price_formatted: formatCop(found.variant.price_cop),
    compare_at_price_cop: found.variant.compare_at_price_cop,
    compare_at_formatted: found.variant.compare_at_price_cop
      ? formatCop(found.variant.compare_at_price_cop)
      : null,
    discount_pct: found.variant.discount_pct,
    price_usd_reference: found.variant.price_usd,
  });
}

export const GET = handle;
export const POST = handle;
