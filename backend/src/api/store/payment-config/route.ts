import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { getPaymentSettingsMasked } from "../../../lib/aura-commerce";

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const settings = await getPaymentSettingsMasked(req.scope);
  return res.json({
    ok: true,
    active_provider: settings.active_provider,
    bold_ready: settings.has_api_key,
    bold_environment: settings.bold_environment,
    bold_payment_methods: settings.bold_payment_methods,
    cod_enabled: settings.cod_enabled,
    cod_allow_full: settings.cod_allow_full,
    cod_allow_advance: settings.cod_allow_advance,
    cod_advance_percent: settings.cod_advance_percent,
  });
}
