import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import {
  getRichCatalog,
  updateCatalogProductDemo,
} from "../../../../lib/aura-commerce";

export async function PATCH(req: MedusaRequest, res: MedusaResponse) {
  const productId = req.params.id;
  const body = (req.body || {}) as {
    variant_id?: string;
    title?: string;
    description?: string;
    seo_title?: string;
    seo_description?: string;
    price_cop?: number;
    inventory_qty?: number;
    image_url?: string;
  };

  const catalog = await getRichCatalog(req.scope);
  const product = catalog.find((p) => p.id === productId);
  if (!product) {
    return res
      .status(404)
      .json({ ok: false, message: `Producto no encontrado: ${productId}` });
  }

  const variant =
    product.variants.find((v) => v.id === body.variant_id) ||
    product.variants[0];

  await updateCatalogProductDemo(req.scope, {
    productId: product.id,
    variantId: variant.id,
    title: body.title,
    description: body.description,
    seoTitle: body.seo_title,
    seoDescription: body.seo_description,
    priceCop:
      typeof body.price_cop === "number" ? body.price_cop : undefined,
    inventoryQty:
      typeof body.inventory_qty === "number" ? body.inventory_qty : undefined,
    inventoryItemId: variant.inventory_item_id || undefined,
    locationId: variant.location_id || undefined,
    imageUrl: body.image_url,
  });

  const refreshed = (await getRichCatalog(req.scope)).find(
    (p) => p.id === productId
  );
  return res.json({ ok: true, product: refreshed });
}
