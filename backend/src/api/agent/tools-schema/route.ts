import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { AURA_AGENT_TOOLS } from "../../../lib/aura-mcp";

export async function GET(_req: MedusaRequest, res: MedusaResponse) {
  const baseUrl = process.env.MEDUSA_BACKEND_URL || "http://localhost:9000";

  const tools = AURA_AGENT_TOOLS.map((t) => ({
    name: t.name,
    method: "POST",
    url: `${baseUrl}${t.http_path}`,
    description: t.description,
    parameters: t.inputSchema,
  }));

  return res.json({
    platform: "Universal Agent HTTP + MCP Commerce Gateway (Compatible Lety.ai, OpenAI, n8n)",
    mcp_endpoint: `${baseUrl}/mcp`,
    openapi_spec_url: `${baseUrl}/agent/openapi.json`,
    universal_invoke_url: `${baseUrl}/agent/invoke`,
    tools,
  });
}
