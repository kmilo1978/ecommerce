import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { listShippingZones } from "../../../../lib/aura-suite";

async function handle(req: MedusaRequest, res: MedusaResponse) {
  const zones = await listShippingZones(req.scope, true);
  return res.json({ ok: true, count: zones.length, zones });
}

export const GET = handle;
export const POST = handle;
