import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { listShippingZones } from "../../../lib/aura-suite";

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const zones = await listShippingZones(req.scope, true);
  return res.json({ ok: true, zones });
}
