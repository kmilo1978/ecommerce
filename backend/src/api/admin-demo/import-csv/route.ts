import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { ContainerRegistrationKeys, Modules, ProductStatus } from "@medusajs/framework/utils";
import {
  createInventoryLevelsWorkflow,
  createProductCategoriesWorkflow,
  createProductsWorkflow,
} from "@medusajs/medusa/core-flows";
import {
  getRichCatalog,
  updateCatalogProductDemo,
} from "../../../lib/aura-commerce";

function parseSimpleCsv(text: string): Record<string, string>[] {
  const lines = text
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .filter((l) => l.trim().length > 0);
  if (lines.length < 2) return [];

  const splitLine = (line: string): string[] => {
    const out: string[] = [];
    let cur = "";
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = !inQuotes;
      } else if (ch === "," && !inQuotes) {
        out.push(cur.trim());
        cur = "";
      } else {
        cur += ch;
      }
    }
    out.push(cur.trim());
    return out;
  };

  const headers = splitLine(lines[0]);
  return lines.slice(1).map((line) => {
    const vals = splitLine(line);
    const row: Record<string, string> = {};
    headers.forEach((h, idx) => {
      row[h] = vals[idx] || "";
    });
    return row;
  });
}

function slugify(val: string): string {
  return val
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const body = (req.body || {}) as { csv_text?: string };
  if (!body.csv_text) {
    return res
      .status(400)
      .json({ ok: false, message: "Debes enviar 'csv_text' para importar." });
  }

  const parsed = parseSimpleCsv(body.csv_text);
  const catalog = await getRichCatalog(req.scope);
  const rate = Number(process.env.DEMO_USD_TO_COP || 4000);

  let updated = 0;
  let created = 0;
  const rejected: { row: number; reason: string }[] = [];
  const toCreate: Record<string, string>[] = [];

  for (let i = 0; i < parsed.length; i++) {
    const row = parsed[i];
    const sku = row["SKU"] || row["Variant SKU"] || "";
    const handle = row["Handle"] || "";

    const matchedProduct = catalog.find(
      (p) =>
        (handle && p.handle === handle) ||
        (sku && p.variants.some((v) => v.sku.toLowerCase() === sku.toLowerCase()))
    );

    if (!matchedProduct) {
      if (row["Nombre"] || row["Title"]) {
        toCreate.push(row);
      } else {
        rejected.push({ row: i + 2, reason: "Falta Nombre/Title para crear producto" });
      }
      continue;
    }

    const matchedVariant =
      matchedProduct.variants.find(
        (v) => v.sku.toLowerCase() === sku.toLowerCase()
      ) || matchedProduct.variants[0];

    const rawPriceCop = row["Precio COP"]
      ? Number(row["Precio COP"])
      : row["Variant Price"]
      ? Math.round((Number(row["Variant Price"]) * rate) / 100) * 100
      : undefined;

    const rawInventory =
      row["Inventario"] !== undefined && row["Inventario"] !== ""
        ? Number(row["Inventario"])
        : row["Variant Inventory Qty"]
        ? Number(row["Variant Inventory Qty"])
        : undefined;

    if (rawPriceCop !== undefined && Number.isNaN(rawPriceCop)) {
      rejected.push({ row: i + 2, reason: "Precio inválido" });
      continue;
    }

    await updateCatalogProductDemo(req.scope, {
      productId: matchedProduct.id,
      variantId: matchedVariant.id,
      title: row["Nombre"] || row["Title"] || undefined,
      priceCop: rawPriceCop,
      inventoryQty:
        rawInventory !== undefined && !Number.isNaN(rawInventory)
          ? rawInventory
          : undefined,
      inventoryItemId: matchedVariant.inventory_item_id || undefined,
      locationId: matchedVariant.location_id || undefined,
    });
    updated++;
  }

  // Crear productos nuevos en Medusa si no existían aún
  if (toCreate.length) {
    const productModule = req.scope.resolve(Modules.PRODUCT);
    const fulfillmentModule = req.scope.resolve(Modules.FULFILLMENT);
    const salesChannelModule = req.scope.resolve(Modules.SALES_CHANNEL);
    const query = req.scope.resolve(ContainerRegistrationKeys.QUERY);

    const existingCats = await productModule.listProductCategories({}, { take: 50 });
    const catMap = new Map(existingCats.map((c) => [c.handle, c.id]));

    const newCatNames = Array.from(
      new Set(
        toCreate
          .map((r) => (r["Categoría"] || r["Type"] || "General").trim())
          .filter(Boolean)
      )
    );
    const missingCats = newCatNames.filter((n) => !catMap.has(slugify(n)));
    if (missingCats.length) {
      const { result: createdCats } = await createProductCategoriesWorkflow(
        req.scope
      ).run({
        input: {
          product_categories: missingCats.map((name) => ({
            name,
            handle: slugify(name),
            is_active: true,
          })),
        },
      });
      for (const c of createdCats) catMap.set(c.handle, c.id);
    }

    const [shippingProfile] = await fulfillmentModule.listShippingProfiles({
      type: "default",
    });
    const [salesChannel] = await salesChannelModule.listSalesChannels();
    const { data: locations } = await query.graph({
      entity: "stock_location",
      fields: ["id"],
    });
    const locationId = (locations as { id: string }[])[0]?.id;

    const skuQtyMap = new Map<string, number>();
    await createProductsWorkflow(req.scope).run({
      input: {
        products: toCreate.map((row, idx) => {
          const title = (row["Nombre"] || row["Title"]).trim();
          const catName = (row["Categoría"] || row["Type"] || "General").trim();
          const catId = catMap.get(slugify(catName));
          const sku =
            (row["SKU"] || row["Variant SKU"] || "").trim() ||
            `SKU-${Date.now()}-${idx + 1}`;
          const variantTitle =
            (row["Variante"] || row["Option1 Value"] || "Única").trim();
          const priceCop = row["Precio COP"]
            ? Number(row["Precio COP"])
            : Math.round((Number(row["Variant Price"] || 0) * rate) / 100) * 100;
          const qty = Number(row["Inventario"] || row["Variant Inventory Qty"] || 10);
          skuQtyMap.set(sku, Number.isFinite(qty) ? qty : 10);

          const mainImg = (row["URL de imagen principal"] || row["Image Src"] || "").trim();
          const imgs = mainImg ? [{ url: mainImg }] : [];

          return {
            title,
            description: (row["Descripción"] || row["Body (HTML)"] || title).trim(),
            handle: (row["Handle"] || slugify(title) || sku.toLowerCase()).trim(),
            status: ProductStatus.PUBLISHED,
            shipping_profile_id: shippingProfile?.id,
            category_ids: catId ? [catId] : [],
            images: imgs,
            thumbnail: mainImg || undefined,
            options: [{ title: "Presentación", values: [variantTitle] }],
            variants: [
              {
                title: variantTitle,
                sku,
                manage_inventory: true,
                options: { Presentación: variantTitle },
                prices: [{ amount: priceCop || 50000, currency_code: "cop" }],
              },
            ],
            sales_channels: salesChannel ? [{ id: salesChannel.id }] : [],
            metadata: {
              material: row["Material"] || "",
              color: row["Color"] || "",
              simulated_demo_data: true,
            },
          };
        }),
      },
    });
    created = toCreate.length;

    if (locationId) {
      const { data: invItems } = await query.graph({
        entity: "inventory_item",
        fields: ["id", "sku", "location_levels.id"],
      });
      const levels = (invItems as { id: string; sku: string | null; location_levels?: unknown[] }[])
        .filter((it) => it.sku && skuQtyMap.has(it.sku) && !it.location_levels?.length)
        .map((it) => ({
          location_id: locationId,
          inventory_item_id: it.id,
          stocked_quantity: skuQtyMap.get(it.sku!)!,
        }));
      if (levels.length) {
        await createInventoryLevelsWorkflow(req.scope).run({
          input: { inventory_levels: levels },
        });
      }
    }
  }

  return res.json({
    ok: true,
    report: {
      rows_received: parsed.length,
      created_in_medusa: created,
      updated_in_medusa: updated,
      rejected_count: rejected.length,
      rejected,
    },
  });
}
