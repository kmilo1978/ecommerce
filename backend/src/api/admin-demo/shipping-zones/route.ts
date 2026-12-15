import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import {
  deleteShippingZone,
  listShippingZones,
  saveShippingZone,
} from "../../../lib/aura-suite";

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const zones = await listShippingZones(req.scope, false);
  return res.json({ ok: true, zones });
}

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const body = (req.body || {}) as {
    id?: string;
    name?: string;
    cities?: string;
    rate_cop?: number;
    free_above_cop?: number;
    estimated_days?: string;
    is_active?: boolean;
  };
  if (!body.name?.trim()) {
    return res
      .status(400)
      .json({ ok: false, message: "El nombre de la zona es obligatorio." });
  }
  const zone = await saveShippingZone(req.scope, {
    id: body.id,
    name: body.name,
    cities: body.cities,
    rate_cop: body.rate_cop,
    free_above_cop: body.free_above_cop,
    estimated_days: body.estimated_days,
    is_active: body.is_active,
  });
  return res.json({ ok: true, zone });
}

export async function DELETE(req: MedusaRequest, res: MedusaResponse) {
  const body = (req.body || {}) as { id?: string };
  if (!body.id) {
    return res.status(400).json({ ok: false, message: "Falta id de zona." });
  }
  await deleteShippingZone(req.scope, body.id);
  return res.json({ ok: true });
}
