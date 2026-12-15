import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import {
  getPaymentSettingsMasked,
  savePaymentSettings,
} from "../../../lib/aura-commerce";

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const settings = await getPaymentSettingsMasked(req.scope);
  return res.json({ ok: true, settings });
}

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const body = (req.body || {}) as {
    active_provider?: "pp_system_default" | "bold";
    bold_environment?: "sandbox" | "production";
    bold_api_key?: string;
    bold_webhook_secret?: string;
    bold_payment_methods?: string[];
    bold_callback_url?: string;
    cod_enabled?: boolean;
    cod_allow_full?: boolean;
    cod_allow_advance?: boolean;
    cod_advance_percent?: number;
    clear_keys?: boolean;
  };

  const settings = await savePaymentSettings(req.scope, body);
  return res.json({ ok: true, settings });
}
