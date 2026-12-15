import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { listAbandonedCarts } from "../../../lib/aura-commerce";

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const carts = await listAbandonedCarts(req.scope);
  return res.json({ ok: true, count: carts.length, abandoned_carts: carts });
}
