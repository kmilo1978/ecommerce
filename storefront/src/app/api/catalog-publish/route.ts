import { NextRequest, NextResponse } from "next/server";
import { readFile, writeFile } from "fs/promises";
import path from "path";

type DraftCandidate = {
  id: string;
  sku: string;
  title: string;
  category: string;
  description: string;
  price_cop: number | null;
  stock: number | null;
  image_url: string;
  source_page: number;
  source_hash: string;
};

type CatalogEntry = {
  id: string;
  base_sku: string;
  handle: string;
  title: string;
  subtitle: string;
  description: string;
  category: string;
  category_handle: string;
  brand: string;
  reference: string;
  volume: string;
  gender: string;
  notes?: string[];
  material: string;
  color: string;
  images: string[];
  thumbnail: string;
  price_cop: number;
  compare_at_price_cop: number;
};

function slugify(val: string): string {
  return val
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const candidates: DraftCandidate[] = Array.isArray(body?.candidates)
      ? body.candidates
      : [];

    if (candidates.length === 0) {
      return NextResponse.json(
        { ok: false, message: "No se seleccionaron candidatos para publicar." },
        { status: 400 }
      );
    }

    const catalogPath = path.join(
      process.cwd(),
      "src",
      "data",
      "blue_bloom_catalog.json"
    );
    const raw = await readFile(catalogPath, "utf-8");
    const catalog: CatalogEntry[] = JSON.parse(raw);

    let added = 0;
    let updated = 0;
    let skipped = 0;

    for (const c of candidates) {
      const cleanSku = String(c.sku || "").trim().toUpperCase();
      const cleanTitle = String(c.title || "").trim();
      const price =
        c.price_cop !== null && Number.isFinite(Number(c.price_cop)) && Number(c.price_cop) > 0
          ? Number(c.price_cop)
          : 0;

      // Regla del manifiesto: no publicar candidatos sin SKU, sin título o sin precio válido confirmado
      if (!cleanSku || !cleanTitle || price <= 0) {
        skipped += 1;
        continue;
      }

      const catName = String(c.category || "General").trim() || "General";
      const catHandle = slugify(catName) || "general";
      const handle = slugify(`${catHandle}-${cleanSku}`) || slugify(cleanSku);

      const existing = catalog.find(
        (item) =>
          item.base_sku.toUpperCase() === cleanSku || item.handle === handle
      );

      if (existing) {
        existing.title = cleanTitle;
        existing.description = String(c.description || existing.description).trim();
        existing.category = catName;
        existing.category_handle = catHandle;
        existing.price_cop = price;
        if (c.image_url) {
          existing.images = [c.image_url];
          existing.thumbnail = c.image_url;
        }
        updated += 1;
      } else {
        catalog.push({
          id: `prod_${handle}`,
          base_sku: cleanSku,
          handle,
          title: cleanTitle,
          subtitle: `Ref. ${cleanSku} · ${catName}`,
          description: String(c.description || cleanTitle).trim(),
          category: catName,
          category_handle: catHandle,
          brand: "Catálogo",
          reference: cleanSku,
          volume: "",
          gender: "",
          material: catName,
          color: "",
          images: c.image_url ? [c.image_url] : [],
          thumbnail: c.image_url || "",
          price_cop: price,
          compare_at_price_cop: price,
        });
        added += 1;
      }
    }

    if (added > 0 || updated > 0) {
      await writeFile(catalogPath, JSON.stringify(catalog, null, 2), "utf-8");
    }

    return NextResponse.json({
      ok: true,
      added,
      updated,
      skipped,
      total: catalog.length,
      message: `Publicación completada: ${added} nuevos, ${updated} actualizados${skipped > 0 ? `, ${skipped} omitidos (falta precio válido)` : ""}.`,
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        message:
          err instanceof Error ? err.message : "Error publicando candidatos.",
      },
      { status: 500 }
    );
  }
}
