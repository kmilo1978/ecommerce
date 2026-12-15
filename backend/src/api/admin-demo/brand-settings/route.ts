import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import {
  BrandSettings,
  getBrandSettings,
  saveBrandSettings,
} from "../../../lib/aura-commerce";

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const brand = await getBrandSettings(req.scope);
  return res.json({ ok: true, brand });
}

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const body = (req.body || {}) as Partial<BrandSettings> & {
    reset_defaults?: boolean;
  };
  try {
    const brand = await saveBrandSettings(req.scope, body);
    return res.json({ ok: true, brand });
  } catch (err) {
    return res.status(400).json({
      ok: false,
      message:
        err instanceof Error
          ? err.message
          : "No fue posible guardar la personalización de marca.",
    });
  }
}
