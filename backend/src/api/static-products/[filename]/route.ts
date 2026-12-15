import fs from "node:fs";
import path from "node:path";
import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const filename = path.basename(req.params.filename || "");
  if (!filename || !/^[a-zA-Z0-9._-]+\.webp$/i.test(filename)) {
    return res.status(400).json({ message: "Nombre de archivo inválido." });
  }

  const filePath = path.resolve(process.cwd(), "static", "products", filename);
  if (!fs.existsSync(filePath)) {
    return res.status(404).json({ message: "Imagen no encontrada." });
  }

  res.setHeader("Content-Type", "image/webp");
  res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
  const buffer = fs.readFileSync(filePath);
  return res.status(200).send(buffer);
}
