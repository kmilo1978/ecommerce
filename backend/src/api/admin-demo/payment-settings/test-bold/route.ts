import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { testBoldConnection } from "../../../../lib/aura-commerce";

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const body = (req.body || {}) as { bold_api_key?: string };
  const result = await testBoldConnection(req.scope, body.bold_api_key);
  return res.status(result.ok ? 200 : 200).json(result);
}
