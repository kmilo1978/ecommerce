import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { findProductOrVariant } from "../../../../lib/aura-commerce";

async function handle(req: MedusaRequest, res: MedusaResponse) {
  const input = (req.method === "GET" ? req.query : req.body || {}) as {
    identifier?: string;
    sku?: string;
    variant_id?: string;
    variant?: string;
  };
  const target = input.identifier || input.sku || input.variant_id || "";
  if (!target) {
    return res
      .status(400)
      .json({ ok: false, message: "Debes indicar identifier, sku o variant_id." });
  }

  const found = await findProductOrVariant(
    req.scope,
    String(target),
    input.variant ? String(input.variant) : undefined
  );
  if (!found) {
    return res
      .status(404)
      .json({ ok: false, message: `No se encontró el SKU o producto: ${target}` });
  }

  return res.json({
    ok: true,
    simulated_demo_data: true,
    product_title: found.product.title,
    variant_id: found.variant.id,
    sku: found.variant.sku,
    variant_title: found.variant.title,
    available_quantity: found.variant.inventory_qty,
    in_stock: found.variant.inventory_qty > 0,
    all_variants: found.product.variants.map((v) => ({
      variant_id: v.id,
      sku: v.sku,
      title: v.title,
      available_quantity: v.inventory_qty,
    })),
  });
}

export const GET = handle;
export const POST = handle;
