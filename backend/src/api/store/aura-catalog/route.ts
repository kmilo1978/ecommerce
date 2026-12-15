import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { getColombiaRegion, getRichCatalog } from "../../../lib/aura-commerce";

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const q = typeof req.query.q === "string" ? req.query.q : undefined;
  const category =
    typeof req.query.category === "string" ? req.query.category : undefined;
  const maxPriceCop =
    typeof req.query.max_price_cop === "string"
      ? Number(req.query.max_price_cop)
      : undefined;
  const onlyDiscounted = req.query.discounted === "true";

  const products = await getRichCatalog(req.scope, {
    query: q,
    category,
    maxPriceCop: Number.isFinite(maxPriceCop) ? maxPriceCop : undefined,
    onlyDiscounted,
  });

  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY);
  const { data: categories } = await query.graph({
    entity: "product_category",
    fields: ["id", "name", "handle", "description"],
  });
  const { data: shippingOptions } = await query.graph({
    entity: "shipping_option",
    fields: ["id", "name", "prices.amount", "prices.currency_code"],
  });

  const region = await getColombiaRegion(req.scope);

  return res.json({
    brand: "Aura Jewelry",
    demo_notice:
      "Catálogo ficticio de demostración. Precios en COP e inventarios simulados.",
    currency: "COP",
    region_id: region?.id || null,
    categories,
    shipping_options: shippingOptions,
    count: products.length,
    products,
  });
}
