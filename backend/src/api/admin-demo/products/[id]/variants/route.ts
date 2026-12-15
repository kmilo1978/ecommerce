import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import {
  addProductVariantDemo,
  deleteProductVariantDemo,
  getRichCatalog,
  updateCatalogProductDemo,
} from "../../../../../lib/aura-commerce";

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const productId = req.params.id;
  const body = (req.body || {}) as {
    title?: string;
    size?: string;
    color?: string;
    audience?: string;
    sku?: string;
    price_cop?: number;
    inventory_qty?: number;
  };

  if (typeof body.price_cop !== "number" || body.price_cop <= 0) {
    return res.status(400).json({
      ok: false,
      message: "Indica un precio en COP válido para la nueva talla o color.",
    });
  }

  try {
    const created = await addProductVariantDemo(req.scope, {
      productId,
      title: body.title,
      size: body.size,
      color: body.color,
      audience: body.audience,
      sku: body.sku,
      priceCop: body.price_cop,
      inventoryQty:
        typeof body.inventory_qty === "number" ? body.inventory_qty : 10,
    });
    const refreshed = (await getRichCatalog(req.scope)).find(
      (p) => p.id === productId
    );
    return res.json({ ok: true, variant: created, product: refreshed });
  } catch (err) {
    console.error("[admin-demo/products/:id/variants POST] error:", err);
    const msg =
      err instanceof Error
        ? err.message
        : Array.isArray(err)
          ? err.map((e) => (e && typeof e === "object" && "message" in e ? String((e as { message: unknown }).message) : String(e))).join("; ")
          : err && typeof err === "object" && "message" in err
            ? String((err as { message: unknown }).message)
            : String(err || "No fue posible agregar la variante.");
    return res.status(400).json({
      ok: false,
      message: msg || "No fue posible agregar la variante.",
    });
  }
}

export async function PATCH(req: MedusaRequest, res: MedusaResponse) {
  const productId = req.params.id;
  const body = (req.body || {}) as {
    variant_id?: string;
    variant_title?: string;
    color?: string;
    size?: string;
    audience?: string;
    price_cop?: number;
    inventory_qty?: number;
  };

  if (!body.variant_id) {
    return res
      .status(400)
      .json({ ok: false, message: "El campo 'variant_id' es obligatorio." });
  }

  const catalog = await getRichCatalog(req.scope);
  const product = catalog.find((p) => p.id === productId);
  const variant = product?.variants.find((v) => v.id === body.variant_id);
  if (!product || !variant) {
    return res
      .status(404)
      .json({ ok: false, message: "Variante no encontrada." });
  }

  await updateCatalogProductDemo(req.scope, {
    productId,
    variantId: variant.id,
    variantTitle: body.variant_title,
    variantColor: body.color,
    variantSize: body.size,
    variantAudience: body.audience,
    priceCop:
      typeof body.price_cop === "number" ? body.price_cop : undefined,
    inventoryQty:
      typeof body.inventory_qty === "number" ? body.inventory_qty : undefined,
    inventoryItemId: variant.inventory_item_id || undefined,
    locationId: variant.location_id || undefined,
  });

  const refreshed = (await getRichCatalog(req.scope)).find(
    (p) => p.id === productId
  );
  return res.json({ ok: true, product: refreshed });
}

export async function DELETE(req: MedusaRequest, res: MedusaResponse) {
  const productId = req.params.id;
  const body = (req.body || {}) as { variant_id?: string };
  if (!body.variant_id) {
    return res
      .status(400)
      .json({ ok: false, message: "El campo 'variant_id' es obligatorio." });
  }

  try {
    await deleteProductVariantDemo(req.scope, productId, body.variant_id);
    const refreshed = (await getRichCatalog(req.scope)).find(
      (p) => p.id === productId
    );
    return res.json({ ok: true, product: refreshed });
  } catch (err) {
    return res.status(400).json({
      ok: false,
      message:
        err instanceof Error
          ? err.message
          : "No fue posible eliminar la variante.",
    });
  }
}
