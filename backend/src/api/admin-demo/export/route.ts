import ExcelJS from "exceljs";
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

function escapeCsvCell(val: unknown): string {
  const str = String(val ?? "");
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const format = String(req.query.format || "csv").toLowerCase();
  const products = await getRichCatalog(req.scope);
  const nowStr = new Date().toISOString().slice(0, 16).replace("T", " ") + " UTC";

  const rows: Record<string, string | number>[] = [];
  for (const p of products) {
    for (const v of p.variants) {
      rows.push({
        ID: v.id,
        SKU: v.sku,
        Nombre: p.title,
        Descripción: p.description,
        Categoría: p.category,
        "Precio COP": v.price_cop,
        "Precio anterior": v.compare_at_price_cop ?? "",
        Inventario: v.inventory_qty,
        Variante: v.title,
        Color: v.color,
        Material: p.material,
        "URL de imagen principal": p.images[0] || p.thumbnail,
        "URL de imágenes adicionales": p.images.slice(1).join(", "),
        Estado: "Publicado (Demo)",
        "Fecha de actualización": nowStr,
      });
    }
  }

  if (format === "xlsx") {
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("Catálogo Aura Jewelry");
    sheet.addRow(HEADERS);
    sheet.getRow(1).font = { bold: true, color: { argb: "FFFAF8F5" } };
    sheet.getRow(1).fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF141414" },
    };

    for (const r of rows) {
      sheet.addRow(HEADERS.map((h) => r[h]));
    }
    sheet.columns.forEach((col) => {
      col.width = 22;
    });

    const buffer = await workbook.xlsx.writeBuffer();
    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    );
    res.setHeader(
      "Content-Disposition",
      'attachment; filename="aura_jewelry_catalogo_demo.xlsx"'
    );
    return res.status(200).send(Buffer.from(buffer));
  }

  const csvLines = [
    HEADERS.map(escapeCsvCell).join(","),
    ...rows.map((r) => HEADERS.map((h) => escapeCsvCell(r[h])).join(",")),
  ];
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader(
    "Content-Disposition",
    'attachment; filename="aura_jewelry_catalogo_demo.csv"'
  );
  return res.status(200).send("\uFEFF" + csvLines.join("\n"));
}
