import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { recordBoldWebhookEvent } from "../../../../lib/aura-commerce";

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const body = (req.body || {}) as Record<string, unknown>;
  const result = await recordBoldWebhookEvent(req.scope, body);
  return res.status(200).json(result);
}
