import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import {
  getTrackingPixelSettings,
  saveTrackingPixelSettings,
} from "../../../lib/aura-suite";

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const pixels = await getTrackingPixelSettings(req.scope, true);
  return res.json({ ok: true, pixels });
}

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const body = (req.body || {}) as {
    meta_pixel_id?: string;
    ga4_measurement_id?: string;
    tiktok_pixel_id?: string;
    gtm_container_id?: string;
    track_view_content?: boolean;
    track_add_to_cart?: boolean;
    track_initiate_checkout?: boolean;
    track_purchase?: boolean;
  };
  const pixels = await saveTrackingPixelSettings(req.scope, body);
  return res.json({ ok: true, pixels });
}
