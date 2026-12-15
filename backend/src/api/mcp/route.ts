import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { getLiveAgentFeaturesSummary, getRichCatalog } from "../../lib/aura-commerce";
import { AURA_AGENT_TOOLS, executeAgentTool } from "../../lib/aura-mcp";
import { listShippingZones } from "../../lib/aura-suite";

type JsonRpcRequest = {
  jsonrpc?: string;
  id?: string | number | null;
  method?: string;
  params?: Record<string, unknown>;
};

const MCP_RESOURCES = [
  {
    uri: "aura://catalog",
    name: "Catálogo completo Aura Jewelry (COP)",
    description: "Productos activos con variantes, tallas (Mujer/Hombre/Niños), colores y stock.",
    mimeType: "application/json",
  },
  {
    uri: "aura://store-features",
    name: "Reglas operativas y pagos activos",
    description: "Bold, Pago Contra Entrega, Flash Sales, cupones y reglas de upsell.",
    mimeType: "application/json",
  },
  {
    uri: "aura://shipping-zones",
    name: "Zonas y tarifas de envío Colombia",
    description: "Ciudades cubiertas, costo de envío COP y umbral para envío gratis.",
    mimeType: "application/json",
  },
];

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const baseUrl = process.env.MEDUSA_BACKEND_URL || "http://localhost:9000";
  const accept = String(req.headers.accept || "");

  if (accept.includes("text/event-stream")) {
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.write(`event: endpoint\ndata: ${baseUrl}/mcp\n\n`);
    res.write(
      `event: message\ndata: ${JSON.stringify({
        jsonrpc: "2.0",
        method: "notifications/ready",
        params: {
          server: "aura-jewelry-commerce-mcp",
          tools_count: AURA_AGENT_TOOLS.length,
        },
      })}\n\n`
    );
    return res.end();
  }

  return res.json({
    ok: true,
    protocol: "Model Context Protocol (MCP)",
    protocolVersion: "2024-11-05",
    transport: "Streamable HTTP JSON-RPC 2.0",
    serverInfo: {
      name: "aura-jewelry-commerce-mcp",
      version: "1.0.0",
    },
    endpoint: `${baseUrl}/mcp`,
    tools_count: AURA_AGENT_TOOLS.length,
    tools: AURA_AGENT_TOOLS.map((t) => ({
      name: t.name,
      description: t.description,
      inputSchema: t.inputSchema,
    })),
    resources: MCP_RESOURCES,
  });
}

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const rpc = (req.body || {}) as JsonRpcRequest;
  const id = rpc.id ?? null;
  const method = rpc.method || "";
  const params = rpc.params || {};
  const agentHeader = String(
    req.headers["user-agent"] || req.headers["x-agent-name"] || "Cliente MCP"
  ).slice(0, 60);

  if (method === "notifications/initialized" || method === "notifications/cancelled") {
    return res.status(202).json({ ok: true });
  }

  const reply = (result: unknown) =>
    res.json({ jsonrpc: "2.0", id, result });

  const replyErr = (code: number, message: string) =>
    res.status(code === -32601 ? 404 : 400).json({
      jsonrpc: "2.0",
      id,
      error: { code, message },
    });

  if (method === "initialize") {
    return reply({
      protocolVersion: "2024-11-05",
      capabilities: {
        tools: { listChanged: false },
        resources: { subscribe: false, listChanged: false },
      },
      serverInfo: {
        name: "aura-jewelry-commerce-mcp",
        version: "1.0.0",
      },
      instructions:
        "Eres un agente comercial conectado a Aura Jewelry (Medusa). Usa search_products para consultar inventario y precios reales en COP, get_shipping_zones para calcular envío, create_cart/add_to_cart para armar el pedido y generate_checkout (o generate_bold_link) para cerrar la venta.",
    });
  }

  if (method === "ping") {
    return reply({});
  }

  if (method === "tools/list") {
    return reply({
      tools: AURA_AGENT_TOOLS.map((t) => ({
        name: t.name,
        description: t.description,
        inputSchema: t.inputSchema,
      })),
    });
  }

  if (method === "tools/call") {
    const toolName = String(params.name || "");
    const toolArgs = (params.arguments || {}) as Record<string, unknown>;
    if (!toolName) {
      return replyErr(-32602, "Falta params.name para tools/call.");
    }
    const exec = await executeAgentTool(req.scope, toolName, toolArgs, {
      protocol: "mcp",
      agentName: agentHeader,
    });
    return reply({
      content: [
        {
          type: "text",
          text: JSON.stringify(exec.data, null, 2),
        },
      ],
      structuredContent: exec.data,
      isError: !exec.ok,
    });
  }

  if (method === "resources/list") {
    return reply({ resources: MCP_RESOURCES });
  }

  if (method === "resources/read") {
    const uri = String(params.uri || "");
    let payload: unknown = null;
    if (uri === "aura://catalog") {
      payload = await getRichCatalog(req.scope);
    } else if (uri === "aura://store-features") {
      payload = await getLiveAgentFeaturesSummary(req.scope);
    } else if (uri === "aura://shipping-zones") {
      payload = await listShippingZones(req.scope, true);
    } else {
      return replyErr(-32602, `Recurso MCP no encontrado: ${uri}`);
    }
    return reply({
      contents: [
        {
          uri,
          mimeType: "application/json",
          text: JSON.stringify(payload, null, 2),
        },
      ],
    });
  }

  return replyErr(-32601, `Método MCP no soportado: ${method}`);
}
