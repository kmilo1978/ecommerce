import ExcelJS from "exceljs";
import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import {
  createCatalogProductFromImport,
  getRichCatalog,
  updateCatalogProductDemo,
} from "../../../lib/aura-commerce";

function normalizeRowKeys(rawRow: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(rawRow)) {
    const cleanKey = k
      .trim()
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
    out[cleanKey] = String(v ?? "").trim();
  }
  return out;
}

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

async function parseXlsxBase64(base64Data: string): Promise<Record<string, string>[]> {
  const cleanB64 = base64Data.includes(",") ? base64Data.split(",")[1] : base64Data;
  const buf = Buffer.from(cleanB64, "base64");
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buf as unknown as ArrayBuffer);

  const sheet =
    workbook.worksheets.find((ws) => ws.name.toLowerCase() !== "instrucciones") ||
    workbook.worksheets[0];
  if (!sheet || sheet.rowCount < 2) return [];

  const headerRow = sheet.getRow(1);
  const headers: string[] = [];
  headerRow.eachCell({ includeEmpty: true }, (cell, colNumber) => {
    headers[colNumber] = String(cell.value ?? "").trim();
  });

  const rows: Record<string, string>[] = [];
  for (let rIdx = 2; rIdx <= sheet.rowCount; rIdx++) {
    const rowObj = sheet.getRow(rIdx);
    const record: Record<string, string> = {};
    let hasAnyValue = false;
    for (let c = 1; c < headers.length; c++) {
      const h = headers[c];
      if (!h) continue;
      const cellVal = rowObj.getCell(c).value;
      const textVal =
        cellVal && typeof cellVal === "object" && "text" in cellVal
          ? String((cellVal as { text: unknown }).text ?? "")
          : cellVal && typeof cellVal === "object" && "result" in cellVal
            ? String((cellVal as { result: unknown }).result ?? "")
            : String(cellVal ?? "");
      if (textVal.trim()) hasAnyValue = true;
      record[h] = textVal.trim();
    }
    if (hasAnyValue) rows.push(record);
  }
  return rows;
}

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const body = (req.body || {}) as {
    csv_text?: string;
    xlsx_base64?: string;
    file_name?: string;
  };

  if (!body.csv_text && !body.xlsx_base64) {
    return res.status(400).json({
      ok: false,
      message: "Debes enviar 'csv_text' o 'xlsx_base64' para importar.",
    });
  }

  let rawRows: Record<string, string>[] = [];
  try {
    rawRows = body.xlsx_base64
      ? await parseXlsxBase64(body.xlsx_base64)
      : parseSimpleCsv(body.csv_text || "");
  } catch (err) {
    return res.status(400).json({
      ok: false,
      message:
        err instanceof Error
          ? `No se pudo leer el archivo: ${err.message}`
          : "Archivo Excel o CSV inválido.",
    });
  }

  const catalog = await getRichCatalog(req.scope);
  const rate = Number(process.env.DEMO_USD_TO_COP || 4000);

  let updated = 0;
  let created = 0;
  let skipped = 0;
  const rejected: { row: number; reason: string }[] = [];

  for (let i = 0; i < rawRows.length; i++) {
    const row = normalizeRowKeys(rawRows[i]);
    const sku = row["sku"] || row["variant sku"] || "";
    const handle = row["handle"] || "";
    const title = row["nombre"] || row["title"] || "";
    const description = row["descripcion"] || row["description"] || "";
    const categoryName = row["categoria"] || row["category"] || "";
    const variantTitle = row["variante"] || row["variant"] || "";
    const color = row["color"] || "";
    const material = row["material"] || "";
    const seoTitle = row["titulo seo"] || row["seo_title"] || "";
    const seoDescription = row["meta description"] || row["seo_description"] || "";
    const imageUrl =
      row["url imagen principal"] || row["url de imagen principal"] || row["image_url"] || "";

    const priceField = row["precio cop"] || row["price_cop"] || "";
    const usdField = row["variant price"] || "";
    const rawPriceCop = priceField
      ? Number(priceField.replace(/[^\d.-]/g, ""))
      : usdField
        ? Math.round((Number(usdField) * rate) / 100) * 100
        : undefined;

    const invField = row["inventario"] ?? row["variant inventory qty"] ?? "";
    const rawInventory =
      invField !== undefined && invField !== "" ? Number(invField) : undefined;

    if (rawPriceCop !== undefined && Number.isNaN(rawPriceCop)) {
      rejected.push({ row: i + 2, reason: "Precio inválido" });
      continue;
    }

    const matchedProduct = catalog.find(
      (p) =>
        (handle && p.handle === handle) ||
        (sku && p.variants.some((v) => v.sku.toLowerCase() === sku.toLowerCase()))
    );

    if (matchedProduct) {
      const matchedVariant =
        matchedProduct.variants.find(
          (v) => v.sku.toLowerCase() === sku.toLowerCase()
        ) || matchedProduct.variants[0];

      await updateCatalogProductDemo(req.scope, {
        productId: matchedProduct.id,
        variantId: matchedVariant.id,
        title: title || undefined,
        description: description || undefined,
        seoTitle: seoTitle || undefined,
        seoDescription: seoDescription || undefined,
        priceCop: rawPriceCop,
        inventoryQty:
          rawInventory !== undefined && !Number.isNaN(rawInventory)
            ? rawInventory
            : undefined,
        inventoryItemId: matchedVariant.inventory_item_id || undefined,
        locationId: matchedVariant.location_id || undefined,
        imageUrl: imageUrl || undefined,
      });
      updated++;
      continue;
    }

    if (sku && title && typeof rawPriceCop === "number" && rawPriceCop > 0) {
      await createCatalogProductFromImport(req.scope, {
        sku,
        title,
        description,
        categoryName,
        priceCop: rawPriceCop,
        inventoryQty:
          rawInventory !== undefined && !Number.isNaN(rawInventory)
            ? rawInventory
            : 10,
        variantTitle,
        color,
        material,
        seoTitle,
        seoDescription,
        imageUrl,
      });
      created++;
    } else {
      skipped++;
    }
  }

  return res.json({
    ok: true,
    source: body.file_name || (body.xlsx_base64 ? "excel.xlsx" : "csv_text"),
    report: {
      rows_received: rawRows.length,
      updated_in_medusa: updated,
      created_in_medusa: created,
      skipped_unmatched: skipped,
      rejected_count: rejected.length,
      rejected,
    },
  });
}
