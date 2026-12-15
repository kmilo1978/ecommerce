import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { buildOpenApiSpec } from "../../../lib/aura-mcp";

export async function GET(_req: MedusaRequest, res: MedusaResponse) {
  const baseUrl = process.env.MEDUSA_BACKEND_URL || "http://localhost:9000";
  return res.json(buildOpenApiSpec(baseUrl));
}
