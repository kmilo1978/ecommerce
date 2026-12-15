import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { listFlashSales } from "../../../lib/aura-suite";

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const flash_sales = await listFlashSales(req.scope, true);
  return res.json({ ok: true, flash_sales });
}
