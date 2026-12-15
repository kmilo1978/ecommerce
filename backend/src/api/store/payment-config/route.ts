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
  });
}
