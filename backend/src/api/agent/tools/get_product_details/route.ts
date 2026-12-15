import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { findProductOrVariant } from "../../../../lib/aura-commerce";

async function handle(req: MedusaRequest, res: MedusaResponse) {
  const input = (req.method === "GET" ? req.query : req.body || {}) as {
    identifier?: string;
    id?: string;
    handle?: string;
    sku?: string;
  };
  const target =
    input.identifier || input.id || input.handle || input.sku || "";
  if (!target) {
    return res
      .status(400)
      .json({ ok: false, message: "Debes enviar identifier, id, handle o sku." });
  }

  const found = await findProductOrVariant(req.scope, String(target));
  if (!found) {
    return res
      .status(404)
      .json({ ok: false, message: `Producto no encontrado: ${target}` });
  }

  return res.json({
    ok: true,
    demo_notice: "Precios en COP e inventarios simulados para demostración.",
    product: found.product,
    matched_variant: found.variant,
  });
}

export const GET = handle;
export const POST = handle;
