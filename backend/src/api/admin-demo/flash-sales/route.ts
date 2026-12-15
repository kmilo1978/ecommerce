import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import {
  createOrUpdateFlashSale,
  deleteFlashSale,
  listFlashSales,
} from "../../../lib/aura-suite";

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const flash_sales = await listFlashSales(req.scope, false);
  return res.json({ ok: true, flash_sales });
}

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const body = (req.body || {}) as {
    id?: string;
    title?: string;
    product_id?: string;
    discount_percent?: number;
    duration_hours?: number;
    is_active?: boolean;
  };
  if (!body.title?.trim()) {
    return res
      .status(400)
      .json({ ok: false, message: "El título de la oferta relámpago es obligatorio." });
  }
  const flash_sale = await createOrUpdateFlashSale(req.scope, {
    id: body.id,
    title: body.title,
    product_id: body.product_id,
    discount_percent: Number(body.discount_percent || 20),
    duration_hours: Number(body.duration_hours || 24),
    is_active: body.is_active,
  });
  const flash_sales = await listFlashSales(req.scope, false);
  return res.json({ ok: true, flash_sale, flash_sales });
}

export async function DELETE(req: MedusaRequest, res: MedusaResponse) {
  const body = (req.body || {}) as { id?: string };
  if (!body.id) {
    return res.status(400).json({ ok: false, message: "Falta id de flash sale." });
  }
  await deleteFlashSale(req.scope, body.id);
  const flash_sales = await listFlashSales(req.scope, false);
  return res.json({ ok: true, flash_sales });
}
