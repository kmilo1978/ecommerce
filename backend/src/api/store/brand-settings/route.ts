import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { getBrandSettings } from "../../../lib/aura-commerce";

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const brand = await getBrandSettings(req.scope);
  return res.json({ ok: true, brand });
}
