import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { AURA_AGENT_TOOLS, executeAgentTool } from "../../../lib/aura-mcp";

export async function GET(_req: MedusaRequest, res: MedusaResponse) {
  return res.json({
    ok: true,
    note: "Envía POST a este endpoint con { tool, arguments, agent_name } para ejecutar cualquier herramienta de venta por HTTP.",
    available_tools: AURA_AGENT_TOOLS.map((t) => t.name),
  });
}

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const body = (req.body || {}) as {
    tool?: string;
    name?: string;
    arguments?: Record<string, unknown>;
    params?: Record<string, unknown>;
    agent_name?: string;
  };
  const toolName = String(body.tool || body.name || "").trim();
  if (!toolName) {
    return res.status(400).json({
      ok: false,
      message: "Debes indicar 'tool' (ej: search_products, create_cart, generate_checkout).",
    });
  }

  const args = (body.arguments || body.params || {}) as Record<string, unknown>;
  const exec = await executeAgentTool(req.scope, toolName, args, {
    protocol: "http",
    agentName: body.agent_name || String(req.headers["user-agent"] || "Agente HTTP").slice(0, 60),
  });

  return res.status(exec.ok ? 200 : 400).json(exec.data);
}
