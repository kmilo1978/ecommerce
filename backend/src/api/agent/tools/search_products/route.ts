import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { getRichCatalog } from "../../../../lib/aura-commerce";

async function handle(req: MedusaRequest, res: MedusaResponse) {
  const input = (req.method === "GET" ? req.query : req.body || {}) as {
    query?: string;
    category?: string;
    max_price_cop?: number | string;
    min_price_cop?: number | string;
    only_discounted?: boolean | string;
    only_in_stock?: boolean | string;
  };

  const products = await getRichCatalog(req.scope, {
    query: input.query ? String(input.query) : undefined,
    category: input.category ? String(input.category) : undefined,
    maxPriceCop: input.max_price_cop ? Number(input.max_price_cop) : undefined,
    minPriceCop: input.min_price_cop ? Number(input.min_price_cop) : undefined,
    onlyDiscounted:
      input.only_discounted === true || input.only_discounted === "true",
    onlyInStock: input.only_in_stock === true || input.only_in_stock === "true",
  });

  return res.json({
    ok: true,
    demo_notice: "Precios en COP e inventarios simulados para demostración.",
    count: products.length,
    products,
  });
}

export const GET = handle;
export const POST = handle;
