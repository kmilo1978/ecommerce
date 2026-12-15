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

const SAMPLE_HEADERS = [
  "SKU",
  "Nombre",
  "Descripción",
  "Categoría",
  "Precio COP",
  "Inventario",
  "Variante",
  "Color",
  "Material",
  "Título SEO",
  "Meta Description",
  "URL imagen principal",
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

  if (format === "sample-xlsx") {
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("Plantilla Carga Masiva");
    sheet.addRow(SAMPLE_HEADERS);
    sheet.getRow(1).font = { bold: true, color: { argb: "FFFAF8F5" } };
    sheet.getRow(1).fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF141414" },
    };

    const sampleRows: (string | number)[][] = [];
    for (const p of products.slice(0, 2)) {
      const v = p.variants[0];
      if (!v) continue;
      sampleRows.push([
        v.sku,
        p.title,
        p.description ||
          `${p.title} en ${p.material || "acabado premium"}. Pieza versátil Aura Jewelry.`,
        p.category,
        v.price_cop,
        v.inventory_qty,
        v.title,
        v.color || p.color || "Dorado",
        p.material || "Aleación premium",
        p.seo_title || `${p.title} | Aura Jewelry Colombia`,
        p.seo_description ||
          `Compra ${p.title} en Aura Jewelry Colombia con envío nacional y asesoría por WhatsApp.`,
        p.images[0] || p.thumbnail || "",
      ]);
    }

    const fallbackImg = products[0]?.images?.[0] || "";
    sampleRows.push([
      "AURA-ESMERALDA-M01",
      "Pulsera Esmeralda Minimalista (Muestra Excel)",
      "Pulsera ajustable con dije central verde esmeralda en baño dorado. Ideal para uso diario o regalo especial.",
      "Pulseras",
      159000,
      14,
      "Dorado",
      "Dorado / Esmeralda",
      "Acero inoxidable bañado en oro 18k",
      "Pulsera Esmeralda Minimalista | Aura Jewelry",
      "Compra Pulsera Esmeralda Minimalista en baño oro 18k desde $ 159.000 COP. Envío a toda Colombia.",
      fallbackImg,
    ]);

    if (sampleRows.length < 2) {
      sampleRows.push([
        "AURA-ANILLO-M02",
        "Anillo Solitario Dorado (Muestra Excel)",
        "Anillo minimalista bañado en oro con circonia central brillante.",
        "Anillos",
        135000,
        18,
        "Talla Única Ajustable",
        "Dorado",
        "Acero inoxidable 316L",
        "Anillo Solitario Dorado | Aura Jewelry Colombia",
        "Anillo Solitario Dorado ajustable desde $ 135.000 COP. Disponible con pago contra entrega en Colombia.",
        "",
      ]);
    }

    for (const r of sampleRows) {
      sheet.addRow(r);
    }
    sheet.columns.forEach((col, idx) => {
      col.width = idx === 2 || idx === 10 || idx === 11 ? 38 : 22;
    });

    const guide = workbook.addWorksheet("Instrucciones");
    guide.addRow(["Columna", "¿Es obligatoria?", "Para qué sirve y ejemplo"]);
    guide.getRow(1).font = { bold: true };
    const guideRows = [
      ["SKU", "Sí", "Código único de la pieza. Si ya existe en Medusa, la actualiza; si es nuevo, crea el producto automáticamente."],
      ["Nombre", "Sí (si es nuevo)", "Nombre visible de la joya en la tienda."],
      ["Descripción", "Recomendado", "Descripción larga visible en la ficha del producto."],
      ["Categoría", "Recomendado", "Ej: Pulseras, Collares, Anillos, Pendientes, Accesorios."],
      ["Precio COP", "Sí", "Número entero en pesos colombianos sin puntos ni signos (ej: 159000)."],
      ["Inventario", "Recomendado", "Unidades disponibles en bodega (ej: 14)."],
      ["Variante", "Opcional", "Nombre de variante o talla (ej: Dorado, Única, Talla 7)."],
      ["Color", "Opcional", "Color principal de la pieza."],
      ["Material", "Opcional", "Material de fabricación para ficha técnica y SEO."],
      ["Título SEO", "Opcional", "Título corto para Google y WhatsApp (máximo 60 caracteres)."],
      ["Meta Description", "Opcional", "Resumen corto para Google y WhatsApp (máximo 155 caracteres)."],
      ["URL imagen principal", "Opcional", "URL pública https://... o ruta /static-products/... de la imagen."],
    ];
    for (const g of guideRows) guide.addRow(g);
    guide.getColumn(1).width = 24;
    guide.getColumn(2).width = 18;
    guide.getColumn(3).width = 72;

    const buffer = await workbook.xlsx.writeBuffer();
    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    );
    res.setHeader(
      "Content-Disposition",
      'attachment; filename="aura_jewelry_plantilla_muestra.xlsx"'
    );
    return res.status(200).send(Buffer.from(buffer));
  }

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
