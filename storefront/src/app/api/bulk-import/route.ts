import { NextRequest, NextResponse } from "next/server";
import { mkdir, readFile, writeFile } from "fs/promises";
import path from "path";

type CatalogEntry = {
  id: string;
  base_sku: string;
  handle: string;
  title: string;
  price_cop: number;
  compare_at_price_cop?: number;
  [key: string]: unknown;
};

function parseCsvLine(line: string, sep: string): string[] {
  return line.split(sep).map((cell) => cell.trim().replace(/^"|"$/g, ""));
}

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    const format = (formData.get("format") as string) || "unknown";

    if (!file) {
      return NextResponse.json(
        { ok: false, message: "No se recibió ningún archivo." },
        { status: 400 }
      );
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    const uploadsDir = path.join(process.cwd(), "..", "data", "uploads");
    await mkdir(uploadsDir, { recursive: true });

    const safeName = `${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
    const savedPath = path.join(uploadsDir, safeName);
    await writeFile(savedPath, buffer);

    let rowsDetected = 0;
    let updatedCount = 0;

    if (format === "csv" || file.name.toLowerCase().endsWith(".csv")) {
      const text = buffer.toString("utf-8");
      const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
      if (lines.length >= 2) {
        const sep = lines[0].includes(";") ? ";" : ",";
        const headers = parseCsvLine(lines[0], sep).map((h) => h.toLowerCase());
        const skuIdx = headers.findIndex((h) =>
          ["sku", "base_sku", "referencia", "ref", "handle"].includes(h)
        );
        const priceIdx = headers.findIndex((h) =>
          ["price_cop", "precio", "price", "valor"].includes(h)
        );
        const titleIdx = headers.findIndex((h) =>
          ["title", "nombre", "producto", "name"].includes(h)
        );

        rowsDetected = lines.length - 1;

        if (skuIdx >= 0 && (priceIdx >= 0 || titleIdx >= 0)) {
          const catalogPath = path.join(
            process.cwd(),
            "src",
            "data",
            "blue_bloom_catalog.json"
          );
          const rawCatalog = await readFile(catalogPath, "utf-8");
          const catalog: CatalogEntry[] = JSON.parse(rawCatalog);

          for (let i = 1; i < lines.length; i++) {
            const cols = parseCsvLine(lines[i], sep);
            const key = (cols[skuIdx] || "").toLowerCase();
            if (!key) continue;
            const target = catalog.find(
              (item) =>
                item.base_sku.toLowerCase() === key ||
                item.handle.toLowerCase() === key
            );
            if (!target) continue;

            if (priceIdx >= 0) {
              const num = Number((cols[priceIdx] || "").replace(/[^\d]/g, ""));
              if (Number.isFinite(num) && num > 0) {
                target.price_cop = num;
              }
            }
            if (titleIdx >= 0 && cols[titleIdx]) {
              target.title = cols[titleIdx];
            }
            updatedCount += 1;
          }

          if (updatedCount > 0) {
            await writeFile(
              catalogPath,
              JSON.stringify(catalog, null, 2),
              "utf-8"
            );
          }
        }
      }
    }

    const message =
      updatedCount > 0
        ? `¡Listo! Archivo "${file.name}" procesado: ${updatedCount} de ${rowsDetected} productos actualizados en el catálogo.`
        : rowsDetected > 0
          ? `Archivo "${file.name}" guardado en data/uploads (${rowsDetected} filas detectadas). Usa columnas "sku" y "precio" (o "price_cop") para actualizar precios automáticamente.`
          : `Archivo "${file.name}" (${format.toUpperCase()}) cargado correctamente en data/uploads.`;

    return NextResponse.json({
      ok: true,
      filename: file.name,
      format,
      count: rowsDetected,
      updated: updatedCount,
      message,
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        message:
          err instanceof Error
            ? err.message
            : "Error procesando la subida masiva.",
      },
      { status: 500 }
    );
  }
}
