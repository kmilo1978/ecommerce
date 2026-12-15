import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { getLiveAgentFeaturesSummary } from "../../../../lib/aura-commerce";

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const summary = await getLiveAgentFeaturesSummary(req.scope);
  return res.json({ ok: true, ...summary });
}

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const summary = await getLiveAgentFeaturesSummary(req.scope);
  return res.json({ ok: true, ...summary });
}
