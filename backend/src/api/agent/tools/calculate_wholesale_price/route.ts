import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { executeAgentTool } from "../../../../lib/aura-mcp";

async function handle(req: MedusaRequest, res: MedusaResponse) {
  const args = (req.method === "GET" ? req.query : req.body || {}) as Record<string, unknown>;
  const result = await executeAgentTool(req.scope, "calculate_wholesale_price", args, {
    protocol: "http",
    agentName: String(req.headers["x-agent-name"] || "HTTP Agent"),
  });
  return res.status(result.ok ? 200 : 400).json(result.data);
}

export const GET = handle;
export const POST = handle;
