import fs from "node:fs";
import { google } from "googleapis";
import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { getRichCatalog } from "../../../lib/aura-commerce";

const HEADERS = [
  "ID",
  "SKU",
  "Nombre",
  "Descripción",
  "Categoría",
  "Precio COP",
  "Precio anterior",
  "Inventario",
  "Variante",
  "Color",
  "Material",
  "URL de imagen principal",
  "URL de imágenes adicionales",
  "Estado",
  "Fecha de actualización",
];

function loadCredentials(): Record<string, unknown> | null {
  const raw = process.env.GOOGLE_SERVICE_ACCOUNT_JSON;
  if (!raw) return null;
  if (raw.trim().startsWith("{")) {
    return JSON.parse(raw);
  }
  if (fs.existsSync(raw)) {
    return JSON.parse(fs.readFileSync(raw, "utf-8"));
  }
  return null;
}

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const spreadsheetId = process.env.GOOGLE_SPREADSHEET_ID;
  const credentials = loadCredentials();
  const products = await getRichCatalog(req.scope);
  const nowStr = new Date().toISOString().slice(0, 16).replace("T", " ") + " UTC";

  const values: (string | number)[][] = [HEADERS];
  for (const p of products) {
    for (const v of p.variants) {
      values.push([
        v.id,
        v.sku,
        p.title,
        p.description,
        p.category,
        v.price_cop,
        v.compare_at_price_cop ?? "",
        v.inventory_qty,
        v.title,
        v.color,
        p.material,
        p.images[0] || p.thumbnail,
        p.images.slice(1).join(", "),
        "Publicado (Demo)",
        nowStr,
      ]);
    }
  }

  if (!spreadsheetId || !credentials) {
    return res.status(200).json({
      ok: false,
      configured: false,
      message:
        "Faltan credenciales oficiales de Google Sheets (GOOGLE_SPREADSHEET_ID y GOOGLE_SERVICE_ACCOUNT_JSON). Se generó la matriz lista para sincronizar o descargar en Excel/CSV.",
      rows_prepared: values.length - 1,
      preview_headers: HEADERS,
      preview_sample: values.slice(1, 4),
    });
  }

  const auth = new google.auth.GoogleAuth({
    credentials,
    scopes: ["https://www.googleapis.com/auth/spreadsheets"],
  });
  const sheets = google.sheets({ version: "v4", auth });

  await sheets.spreadsheets.values.update({
    spreadsheetId,
    range: "Catálogo Aura Jewelry!A1",
    valueInputOption: "USER_ENTERED",
    requestBody: { values },
  });

  return res.json({
    ok: true,
    configured: true,
    spreadsheet_id: spreadsheetId,
    rows_synced: values.length - 1,
    synced_at: nowStr,
  });
}
