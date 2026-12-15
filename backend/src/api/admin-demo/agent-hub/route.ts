import path from "path";
import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import {
  AURA_AGENT_TOOLS,
  executeAgentTool,
  getAgentHubSettings,
  listAgentCallLogs,
  saveAgentHubSettings,
} from "../../../lib/aura-mcp";

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const baseUrl = process.env.MEDUSA_BACKEND_URL || "http://localhost:9000";
  const settings = await getAgentHubSettings(req.scope);
  const logs = await listAgentCallLogs(req.scope, 25);
  const stdioScriptPath = path.resolve(process.cwd(), "mcp-server.mjs");

  return res.json({
    ok: true,
    settings,
    endpoints: {
      mcp_http_url: `${baseUrl}/mcp`,
      http_invoke_url: `${baseUrl}/agent/invoke`,
      openapi_url: `${baseUrl}/agent/openapi.json`,
      tools_schema_url: `${baseUrl}/agent/tools-schema`,
      stdio_script_path: stdioScriptPath,
    },
    tools: AURA_AGENT_TOOLS,
    logs,
  });
}

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const body = (req.body || {}) as {
    action?: "save_settings" | "rotate_key" | "test_tool";
    public_agent_access?: boolean;
    allow_checkout_completion?: boolean;
    allow_lead_capture?: boolean;
    protocol?: "mcp" | "http";
    tool_name?: string;
    arguments?: Record<string, unknown>;
  };

  if (body.action === "test_tool") {
    const toolName = String(body.tool_name || "search_products");
    const exec = await executeAgentTool(
      req.scope,
      toolName,
      body.arguments || {},
      {
        protocol: body.protocol === "mcp" ? "mcp" : "http",
        agentName: "Probador Admin Hub",
      }
    );
    const logs = await listAgentCallLogs(req.scope, 25);
    return res.json({ ok: exec.ok, result: exec.data, logs });
  }

  const settings = await saveAgentHubSettings(req.scope, {
    public_agent_access: body.public_agent_access,
    allow_checkout_completion: body.allow_checkout_completion,
    allow_lead_capture: body.allow_lead_capture,
    rotate_key: body.action === "rotate_key",
  });
  return res.json({ ok: true, settings });
}
