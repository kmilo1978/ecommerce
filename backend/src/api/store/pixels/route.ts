import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import {
  getTrackingPixelSettings,
  logPixelEvent,
} from "../../../lib/aura-suite";

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const pixels = await getTrackingPixelSettings(req.scope, false);
  return res.json({ ok: true, pixels });
}

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const body = (req.body || {}) as {
    event_name?: string;
    payload?: Record<string, unknown>;
  };
  if (!body.event_name?.trim()) {
    return res.status(400).json({ ok: false, message: "Falta event_name." });
  }
  await logPixelEvent(req.scope, body.event_name.trim(), body.payload || {});
  return res.json({ ok: true });
}
